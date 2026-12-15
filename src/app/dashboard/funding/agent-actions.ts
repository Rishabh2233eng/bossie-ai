"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { featureDenied, aiDailyLimit } from "@/lib/billing/entitlements";
import { checkAll } from "@/lib/rate-limit";
import { getProvider, AiNotConfiguredError, AiRequestError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { logErr } from "@/lib/errors";
import { logAudit } from "@/lib/audit";
import { searchConfigured, webSearch } from "@/lib/outreach/search";
import { fetchPublicPage } from "@/lib/outreach/fetch-page";
import {
  buildQueries, filterResults, htmlToText, extractEmails, pickEmail, extractLinkedInCompany, validateExtraction, buildExtractMessages, type SearchHit,
} from "@/lib/outreach/discovery";
import { LIMITS, parseContact } from "@/lib/outreach/core";

const uuid = z.string().uuid();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const refresh = () => revalidatePath("/dashboard/funding");

export async function startDiscoveryAction(ideaId: string): Promise<{ error?: string; message?: string; ids?: string[] }> {
  if (!uuid.safeParse(ideaId).success) return { error: "Idea not found." };
  const { supabase, user, profile } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };
  if (!searchConfigured()) return { error: "Web search is not set up on this server. Add SEARCH_API_KEY to .env.local and restart. You can still add contacts by hand." };
  const blocked = await checkAll([["discover:" + user.id, 5, 86400]]);
  if (blocked) return { error: blocked };
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  await supabase.from("outreach_candidates").delete().eq("idea_id", ideaId).eq("user_id", user.id).eq("status", "found")
    .lt("created_at", new Date(Date.now() - 86400000).toISOString());

  const hits: SearchHit[] = [];
  const queries = buildQueries(profile?.industry ?? null);
  for (let i = 0; i < queries.length; i++) {
    try {
      hits.push(...(await webSearch(queries[i], 6)));
    } catch (e) {
      await logErr("Investor search failed:", e);
      if (i === 0) return { error: "The web search failed. Check SEARCH_API_KEY and your search plan, then try again." };
      break;
    }
    if (i < queries.length - 1) await sleep(1100);
  }

  const picked = filterResults(hits, 8);
  if (picked.length) {
    const { error } = await supabase.from("outreach_candidates").upsert(
      picked.map((h) => ({ user_id: user.id, idea_id: ideaId, source_url: h.url, title: h.title.slice(0, 200), snippet: h.snippet.slice(0, 400) })),
      { onConflict: "idea_id,source_url", ignoreDuplicates: true }
    );
    if (error) {
      await logErr("Saving search results failed:", new Error(error.message));
      return { error: "Could not save the results. Make sure the investor agent database migration has been run." };
    }
  }
  const { data: pending } = await supabase.from("outreach_candidates").select("id")
    .eq("idea_id", ideaId).eq("user_id", user.id).eq("status", "found").order("created_at", { ascending: true }).limit(10);
  await logAudit({ actorId: user.id, action: "outreach.discovery_run", entityType: "business_idea", entityId: ideaId, meta: { results: picked.length } });
  const ids = (pending ?? []).map((r) => r.id as string);
  return ids.length ? { ids } : { ids: [], message: "No new pages to check. Try again later, or add contacts by hand." };
}

export async function analyzeCandidateAction(id: string): Promise<{ error?: string; retryable?: boolean; retryAfterMs?: number; outcome?: string }> {
  if (!uuid.safeParse(id).success) return { error: "Not found." };
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };
  const { data: row } = await supabase.from("outreach_candidates").select("id,source_url,title,status").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!row) return { error: "Not found." };
  if (row.status !== "found") return { outcome: row.status as string };

  const blocked = await checkAll([["analyze:" + user.id, 40, 86400]]);
  if (blocked) return { error: blocked };
  if ((await countRecentUsage(supabase, user.id)) >= (await aiDailyLimit(supabase, user.id))) return { error: "Daily AI usage limit reached. Please try again tomorrow." };

  const reject = async (reason: string) => {
    await supabase.from("outreach_candidates").update({ status: "rejected", reject_reason: reason.slice(0, 200) }).eq("id", id).eq("user_id", user.id);
    return { outcome: "rejected" };
  };

  let page;
  try {
    page = await fetchPublicPage(row.source_url as string);
  } catch (e) {
    console.warn("Page fetch skipped:", e instanceof Error ? e.message : e);
    return reject("Could not open this page.");
  }
  const host = new URL(page.finalUrl).hostname;
  const text = htmlToText(page.html);
  const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(page.html)?.[1] ?? (row.title as string | null) ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (text.length < 200) return reject("The page has too little readable text.");

  let res;
  try {
    res = await getProvider().chat(buildExtractMessages({ url: page.finalUrl, title, text }), { temperature: 0, maxTokens: 400 });
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    await logErr("Page analysis failed:", e);
    if (e instanceof AiRequestError && e.status === 429) return { error: "Rate limit reached.", retryable: true, retryAfterMs: e.retryAfterMs ?? 20000 };
    return { error: "The AI could not respond right now.", retryable: true, retryAfterMs: 3000 };
  }
  await logUsage(supabase, { userId: user.id, feature: "outreach_discovery", model: res.model, promptTokens: res.promptTokens, completionTokens: res.completionTokens });

  let v;
  try {
    v = validateExtraction(extractJson(res.text), text, title);
  } catch {
    return { error: "The AI gave an unreadable answer.", retryable: true, retryAfterMs: 1000 };
  }
  if (!v.ok) return reject(v.reason);

  const { error } = await supabase.from("outreach_candidates").update({
    status: "suggested", organization: v.organization, investor_type: v.type, evidence: v.evidence || null,
    email: pickEmail(extractEmails(page.html, host)), linkedin_url: extractLinkedInCompany(page.html), website_url: new URL(page.finalUrl).origin,
  }).eq("id", id).eq("user_id", user.id);
  if (error) return { error: "Could not save the result." };
  return { outcome: "suggested" };
}

export async function addCandidatesAction(ids: string[]): Promise<{ error?: string; results?: { id: string; contactId?: string; error?: string }[] }> {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 15 || !ids.every((i) => uuid.safeParse(i).success)) return { error: "Choose between 1 and 15 results." };
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "outreach");
  if (denied) return { error: denied };

  const results: { id: string; contactId?: string; error?: string }[] = [];
  for (const id of ids) {
    const { data: c } = await supabase.from("outreach_candidates").select("*").eq("id", id).eq("user_id", user.id).eq("status", "suggested").maybeSingle();
    if (!c) { results.push({ id, error: "No longer available." }); continue; }
    const { count } = await supabase.from("outreach_contacts").select("id", { count: "exact", head: true }).eq("idea_id", c.idea_id);
    if ((count ?? 0) >= LIMITS.contactsPerIdea) { results.push({ id, error: "Contact limit reached for this idea." }); continue; }
    const parsed = parseContact({
      organization: c.organization, investor_type: c.investor_type ?? "other",
      focus_notes: c.evidence ? "From their own page: " + c.evidence : null,
      website_url: c.website_url, source_url: c.source_url, email: c.email, linkedin_url: c.linkedin_url,
    });
    if (!parsed.success) { results.push({ id, error: parsed.error.issues[0].message }); continue; }
    const { data: ins, error } = await supabase.from("outreach_contacts").insert({ ...parsed.data, user_id: user.id, idea_id: c.idea_id }).select("id").single();
    if (error || !ins) { results.push({ id, error: error?.code === "23505" ? "Already in your contacts." : "Could not add." }); continue; }
    await supabase.from("outreach_candidates").update({ status: "added", contact_id: ins.id }).eq("id", id).eq("user_id", user.id);
    results.push({ id, contactId: ins.id as string });
  }
  await logAudit({ actorId: user.id, action: "outreach.candidates_added", meta: { count: results.filter((r) => r.contactId).length } });
  refresh();
  revalidatePath("/dashboard/funding", "layout");
  return { results };
}

export async function dismissCandidateAction(id: string): Promise<{ error?: string }> {
  if (!uuid.safeParse(id).success) return { error: "Not found." };
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("outreach_candidates").update({ status: "dismissed" }).eq("id", id).eq("user_id", user.id).select("id");
  if (!data || data.length === 0) return { error: "Not found." };
  refresh();
  return {};
}
