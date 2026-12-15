"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/guards";
import { featureDenied, aiDailyLimit } from "@/lib/billing/entitlements";
import { getProvider, AiNotConfiguredError, AiRequestError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { figuresFromInputs } from "@/lib/toolkit/figures";
import { checkAll } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { logErr } from "@/lib/errors";
import { adminConfigured } from "@/lib/supabase/admin";
import {
  LIMITS, OUTCOMES, STATUSES, cleanLine, fromHeader, hasPlaceholders, appendFooter, emailSendCheck, parseContact, normalizeDraft,
  statusForOutcome, type InvestorType, type Outcome,
} from "@/lib/outreach/core";
import { buildDraftMessages } from "@/lib/outreach/draft";
import { emailConfigured, fromAddress, sendOutreachEmail } from "@/lib/outreach/email";
import { isSuppressed, suppress } from "@/lib/outreach/suppress";

type Result = { error?: string; message?: string; id?: string };
const uuid = z.string().uuid();
const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI";
const OUTREACH_TYPES: Record<string, InvestorType> = {
  angel: "angel", vc: "vc", incubator: "incubator", accelerator: "accelerator", corporate_program: "corporate_program",
};

function refresh() {
  revalidatePath("/dashboard/investors", "layout");
  revalidatePath("/dashboard/funding", "layout");
}

async function ev(supabase: SupabaseClient, userId: string, contactId: string, kind: string, content: string | null, channel?: string, outcome?: string) {
  const { error } = await supabase.from("outreach_events").insert({
    contact_id: contactId, user_id: userId, kind, content: content ? content.slice(0, 2000) : null, channel: channel ?? null, outcome: outcome ?? null,
  });
  if (error) console.error("Outreach event failed:", error.message);
}

export async function addContactAction(ideaId: string, input: Record<string, unknown>): Promise<Result> {
  if (!uuid.safeParse(ideaId).success) return { error: "Idea not found." };
  const parsed = parseContact(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const { count } = await supabase.from("outreach_contacts").select("id", { count: "exact", head: true }).eq("idea_id", ideaId);
  if ((count ?? 0) >= LIMITS.contactsPerIdea) return { error: "You have reached the limit of " + LIMITS.contactsPerIdea + " contacts for this idea." };

  const { data, error } = await supabase.from("outreach_contacts").insert({ ...parsed.data, user_id: user.id, idea_id: ideaId }).select("id").single();
  if (error || !data) {
    if (error?.code === "23505") return { error: "You already added a contact with that email address." };
    await logErr("Add contact failed:", new Error(error?.message ?? "unknown"));
    return { error: "Could not save the contact. Make sure the investor outreach database migration has been run." };
  }
  refresh();
  return { id: data.id as string, message: "Contact added." };
}

export async function addFromSourceAction(ideaId: string, sourceId: string): Promise<Result> {
  if (!uuid.safeParse(ideaId).success || !uuid.safeParse(sourceId).success) return { error: "Listing not found." };
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };
  const { data: s } = await supabase.from("funding_sources")
    .select("id,organization,name,funding_type,eligibility,website_url,source_url").eq("id", sourceId).eq("status", "verified").maybeSingle();
  if (!s) return { error: "That listing is no longer available." };
  const type = OUTREACH_TYPES[s.funding_type as string];
  if (!type) return { error: "Outreach is for investors and programmes. For grants and schemes, use the official application link on the Funding page." };

  const parsed = parseContact({
    organization: s.organization, investor_type: type, focus_notes: String(s.eligibility ?? "").slice(0, 1000),
    website_url: s.website_url, source_url: s.source_url || s.website_url,
  });
  if (!parsed.success) return { error: "This listing is missing details needed for outreach." };
  const { count } = await supabase.from("outreach_contacts").select("id", { count: "exact", head: true }).eq("idea_id", ideaId);
  if ((count ?? 0) >= LIMITS.contactsPerIdea) return { error: "You have reached the limit of " + LIMITS.contactsPerIdea + " contacts for this idea." };
  const { error } = await supabase.from("outreach_contacts").insert({ ...parsed.data, user_id: user.id, idea_id: ideaId, funding_source_id: sourceId });
  if (error) return { error: error.code === "23505" ? "You already added this listing." : "Could not add the listing." };
  refresh();
  return { message: "Added." };
}

export async function generateDraftAction(contactId: string): Promise<Result> {
  if (!uuid.safeParse(contactId).success) return { error: "Contact not found." };
  const { supabase, user, profile } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };
  const { data: c } = await supabase.from("outreach_contacts").select("*").eq("id", contactId).eq("user_id", user.id).maybeSingle();
  if (!c) return { error: "Contact not found." };
  if (c.do_not_contact) return { error: "This contact asked not to be contacted again." };

  const blocked = await checkAll([["outreach-draft:" + user.id, 20, 86400]]);
  if (blocked) return { error: blocked };
  if ((await countRecentUsage(supabase, user.id)) >= (await aiDailyLimit(supabase, user.id))) return { error: "Daily AI usage limit reached. Please try again tomorrow." };

  const { data: idea } = await supabase.from("business_ideas").select("id,title,description").eq("id", c.idea_id).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const [an, fm] = await Promise.all([
    supabase.from("business_analyses").select("report").eq("idea_id", idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("financial_models").select("inputs").eq("idea_id", idea.id).maybeSingle(),
  ]);
  const secs = (an.data?.report as { sections?: Record<string, { summary?: string }> } | undefined)?.sections ?? {};
  const analysis: Record<string, string> = {};
  for (const k of ["executive_summary", "usp", "target_customers", "pricing"]) {
    const t = secs[k]?.summary;
    if (typeof t === "string" && t.trim()) analysis[k] = t.trim().slice(0, 250);
  }
  const messages = buildDraftMessages({
    founderName: cleanLine(profile?.full_name ?? "", 60) || "the founder",
    idea, location: [profile?.city, profile?.state].filter(Boolean).join(", ") || "India", stage: profile?.business_stage ?? null,
    analysis, figures: fm.data ? figuresFromInputs(fm.data.inputs) : null,
    contact: {
      organization: c.organization, contact_name: c.contact_name, role: c.role, investor_type: c.investor_type as InvestorType, focus_notes: c.focus_notes,
    },
  });

  let draft: ReturnType<typeof normalizeDraft> | null = null;
  for (let attempt = 0; attempt < 2 && !draft; attempt++) {
    try {
      const res = await getProvider().chat(messages, { temperature: 0.5, maxTokens: 1500 });
      await logUsage(supabase, { userId: user.id, feature: "outreach_draft", model: res.model, promptTokens: res.promptTokens, completionTokens: res.completionTokens });
      draft = normalizeDraft(extractJson(res.text));
    } catch (e) {
      if (e instanceof AiNotConfiguredError) return { error: e.message };
      if (e instanceof AiRequestError && e.status === 429) return { error: "The AI provider is busy. Wait a minute and try again." };
      await logErr("Outreach draft attempt failed:", e);
    }
  }
  if (!draft) return { error: "The AI could not produce a usable draft. Please try again." };

  await supabase.from("outreach_messages").delete().eq("contact_id", c.id).eq("status", "draft");
  const rows = [
    { channel: "email", subject: draft.subject, body: draft.email_body },
    { channel: "linkedin_note", subject: null, body: draft.linkedin_note },
    { channel: "linkedin_message", subject: null, body: draft.linkedin_message },
  ].map((r) => ({ ...r, contact_id: c.id, user_id: user.id }));
  const { error } = await supabase.from("outreach_messages").insert(rows);
  if (error) return { error: "Drafts were written but could not be saved. Make sure the investor outreach migration has been run." };
  if (c.status === "new") await supabase.from("outreach_contacts").update({ status: "drafted" }).eq("id", c.id);
  await ev(supabase, user.id, c.id, "drafted", "AI drafts created for review.");
  refresh();
  return { message: "Drafts ready. Read and edit them before using them." };
}

export async function updateMessageAction(messageId: string, subject: string, body: string): Promise<Result> {
  if (!uuid.safeParse(messageId).success) return { error: "Message not found." };
  const { supabase, user } = await requireUser();
  const { data: m } = await supabase.from("outreach_messages").select("id,channel,status").eq("id", messageId).eq("user_id", user.id).maybeSingle();
  if (!m || m.status !== "draft") return { error: "Only drafts can be edited." };
  const b = typeof body === "string" ? body.replace(/\r/g, "").trim() : "";
  const s = cleanLine(subject, 120);
  if (m.channel === "email" && (!s || b.length < 60)) return { error: "An email needs a subject and a message of at least 60 characters." };
  if (m.channel === "linkedin_note" && (b.length < 1 || b.length > LIMITS.noteChars)) return { error: "A LinkedIn note must be 1 to " + LIMITS.noteChars + " characters." };
  if (m.channel === "linkedin_message" && (b.length < 1 || b.length > 1500)) return { error: "A LinkedIn message must be 1 to 1500 characters." };
  if (b.length > 2000) return { error: "The message is too long." };
  const { error } = await supabase.from("outreach_messages").update({ subject: m.channel === "email" ? s : null, body: b, error: null }).eq("id", messageId).eq("user_id", user.id);
  if (error) return { error: "Could not save your edit." };
  refresh();
  return { message: "Saved." };
}

export async function sendEmailAction(messageId: string, confirmed: boolean): Promise<Result> {
  if (!uuid.safeParse(messageId).success) return { error: "Message not found." };
  if (confirmed !== true) return { error: "Tick the confirmation box first." };
  const { supabase, user, profile } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };
  const from = fromAddress();
  if (!emailConfigured() || !from || !adminConfigured()) return { error: "Email sending is not set up on this server. Add RESEND_API_KEY and OUTREACH_FROM_EMAIL (and the Supabase service key) to .env.local, then restart. You can still copy the message and send it yourself." };
  if (!user.email) return { error: "Your account has no email address for replies." };
  const blocked = await checkAll([["outreach-send:" + user.id, 10, 3600]]);
  if (blocked) return { error: blocked };

  const { data: m } = await supabase.from("outreach_messages").select("id,contact_id,channel,subject,body,status").eq("id", messageId).eq("user_id", user.id).maybeSingle();
  if (!m || m.channel !== "email" || m.status !== "draft") return { error: "This message cannot be sent. It may already have been sent." };
  const { data: c } = await supabase.from("outreach_contacts").select("id,email,do_not_contact,status").eq("id", m.contact_id).eq("user_id", user.id).maybeSingle();
  if (!c || !c.email) return { error: "This contact has no email address. Use LinkedIn or their official contact page instead." };
  if (c.do_not_contact || c.status === "do_not_contact") return { error: "This contact asked not to be contacted again." };

  const subject = cleanLine(m.subject, 120);
  const body = String(m.body ?? "");
  if (!subject || body.length < 60) return { error: "Add a subject and a fuller message before sending." };
  if (hasPlaceholders(subject) || hasPlaceholders(body)) return { error: "Remove the [bracketed] placeholder text before sending." };
  if (await isSuppressed(c.email as string)) return { error: "This address cannot be emailed. It is on the opt-out list, or the list could not be checked." };

  const since = new Date(Date.now() - 86400000).toISOString();
  const { count: today } = await supabase.from("outreach_messages").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).eq("channel", "email").eq("status", "sent").gte("sent_at", since);
  if ((today ?? 0) >= LIMITS.dailyEmails) return { error: "You reached today's limit of " + LIMITS.dailyEmails + " outreach emails. Try again tomorrow." };
  const { data: prev } = await supabase.from("outreach_messages").select("sent_at").eq("contact_id", c.id).eq("channel", "email").in("status", ["sent", "manual_sent"]);
  const tooSoon = emailSendCheck((prev ?? []).filter((p) => p.sent_at).map((p) => new Date(p.sent_at as string)));
  if (tooSoon) return { error: tooSoon };

  const { data: claimed } = await supabase.from("outreach_messages").update({ status: "sending", error: null }).eq("id", m.id).eq("status", "draft").select("id");
  if (!claimed || claimed.length === 0) return { error: "This message is already being sent." };

  const name = cleanLine(profile?.full_name ?? "", 60);
  try {
    const sent = await sendOutreachEmail({ to: c.email as string, from: fromHeader(name, BRAND, from), subject, text: appendFooter(body, name, BRAND), replyTo: user.email });
    await supabase.from("outreach_messages").update({ status: "sent", sent_at: new Date().toISOString(), provider_id: sent.id }).eq("id", m.id);
    await ev(supabase, user.id, c.id, "sent", "Email accepted by the email service: " + subject, "email");
    if (["new", "drafted", "no_response"].includes(c.status as string)) await supabase.from("outreach_contacts").update({ status: "contacted" }).eq("id", c.id);
    await logAudit({ actorId: user.id, action: "outreach.email_sent", entityType: "outreach_contact", entityId: c.id });
    refresh();
    return { message: "Sent. The email service accepted it. That does not guarantee delivery. Replies go to " + user.email + ", so log them here." };
  } catch (e) {
    await logErr("Outreach email failed:", e);
    await supabase.from("outreach_messages").update({ status: "draft", error: "The email service rejected this message. Check your sender settings." }).eq("id", m.id);
    return { error: "The email could not be sent. Nothing was delivered. Check your sender settings and try again." };
  }
}

export async function markManualAction(messageId: string, confirmed: boolean): Promise<Result> {
  if (!uuid.safeParse(messageId).success || confirmed !== true) return { error: "Confirm that you sent it yourself first." };
  const { supabase, user } = await requireUser();
  const { data: m } = await supabase.from("outreach_messages").select("id,contact_id,channel,subject,status").eq("id", messageId).eq("user_id", user.id).maybeSingle();
  if (!m || m.status !== "draft") return { error: "This message was already recorded." };
  const { data: c } = await supabase.from("outreach_contacts").select("id,status,do_not_contact").eq("id", m.contact_id).eq("user_id", user.id).maybeSingle();
  if (!c) return { error: "Contact not found." };
  if (c.do_not_contact) return { error: "This contact asked not to be contacted again." };
  await supabase.from("outreach_messages").update({ status: "manual_sent", sent_at: new Date().toISOString() }).eq("id", m.id);
  await ev(supabase, user.id, c.id as string, "manual_sent", "Marked as sent by you (" + String(m.channel).replace("_", " ") + ").", String(m.channel).startsWith("linkedin") ? "linkedin" : "email");
  if (["new", "drafted", "no_response"].includes(c.status as string)) await supabase.from("outreach_contacts").update({ status: "contacted" }).eq("id", c.id);
  refresh();
  return { message: "Recorded." };
}

export async function logReplyAction(contactId: string, channel: string, text: string, outcome: string): Promise<Result> {
  if (!uuid.safeParse(contactId).success) return { error: "Contact not found." };
  if (!(OUTCOMES as readonly string[]).includes(outcome)) return { error: "Choose what the reply said." };
  if (!["email", "linkedin", "other"].includes(channel)) return { error: "Choose where the reply came from." };
  const t = typeof text === "string" ? text.trim() : "";
  if (t.length < 2 || t.length > 2000) return { error: "Paste or summarise the reply (up to 2000 characters)." };
  const { supabase, user } = await requireUser();
  const { data: c } = await supabase.from("outreach_contacts").select("id,email").eq("id", contactId).eq("user_id", user.id).maybeSingle();
  if (!c) return { error: "Contact not found." };

  await ev(supabase, user.id, c.id as string, "reply", t, channel, outcome);
  const next = statusForOutcome(outcome as Outcome);
  const patch: Record<string, unknown> = { status: next };
  if (outcome === "do_not_contact") {
    patch.do_not_contact = true;
    if (c.email && !(await suppress(c.email as string))) await logErr("Could not add an address to the opt-out list:", new Error("suppress failed"));
  }
  await supabase.from("outreach_contacts").update(patch).eq("id", c.id);
  await logAudit({ actorId: user.id, action: "outreach.reply_logged", entityType: "outreach_contact", entityId: c.id as string, meta: { outcome } });
  refresh();
  return { message: "Reply recorded." };
}

export async function setStatusAction(contactId: string, status: string): Promise<Result> {
  if (!uuid.safeParse(contactId).success || !["no_response", "declined"].includes(status) || !(STATUSES as readonly string[]).includes(status)) return { error: "Invalid request." };
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("outreach_contacts").update({ status }).eq("id", contactId).eq("user_id", user.id).select("id");
  if (!data || data.length === 0) return { error: "Contact not found." };
  await ev(supabase, user.id, contactId, "note", "Status set to " + status.replace("_", " ") + " by you.");
  refresh();
  return { message: "Updated." };
}

export async function addNoteAction(contactId: string, text: string): Promise<Result> {
  if (!uuid.safeParse(contactId).success) return { error: "Contact not found." };
  const t = typeof text === "string" ? text.trim() : "";
  if (t.length < 2 || t.length > 2000) return { error: "Enter a note of up to 2000 characters." };
  const { supabase, user } = await requireUser();
  const { data: c } = await supabase.from("outreach_contacts").select("id").eq("id", contactId).eq("user_id", user.id).maybeSingle();
  if (!c) return { error: "Contact not found." };
  await ev(supabase, user.id, contactId, "note", t);
  refresh();
  return { message: "Note added." };
}

export async function deleteContactAction(contactId: string): Promise<Result> {
  if (!uuid.safeParse(contactId).success) return { error: "Contact not found." };
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("outreach_contacts").delete().eq("id", contactId).eq("user_id", user.id).select("id");
  if (!data || data.length === 0) return { error: "Contact not found." };
  refresh();
  return { message: "Deleted." };
}
