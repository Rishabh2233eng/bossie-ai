import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { aiConfigured } from "@/lib/ai/provider";
import { adminConfigured } from "@/lib/supabase/admin";
import { emailConfigured } from "@/lib/outreach/email";
import { DraftPanel, ReplyForm, ContactTools, type MessageRow } from "@/components/investors/outreach-ui";
import { STATUS_LABEL, TYPE_LABEL, OUTCOME_LABEL, type ContactStatus, type InvestorType, type Outcome } from "@/lib/outreach/core";

export const metadata: Metadata = { title: "Investor contact" };

const KIND: Record<string, string> = { drafted: "Drafts created", sent: "Email sent", manual_sent: "Recorded as sent", reply: "Reply received", note: "Note" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) notFound();
  const { supabase, user } = await requireUser();
  const gate = await gateFeature(supabase, user.id, "outreach");
  if (gate) return gate;
  const { data: c } = await supabase.from("outreach_contacts").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!c) notFound();
  const [mRes, eRes] = await Promise.all([
    supabase.from("outreach_messages").select("id,channel,subject,body,status,error,sent_at").eq("contact_id", id).order("created_at", { ascending: true }),
    supabase.from("outreach_events").select("id,kind,channel,outcome,content,created_at").eq("contact_id", id).order("created_at", { ascending: false }).limit(100),
  ]);
  const blocked = c.do_not_contact === true || c.status === "do_not_contact";
  const events = eRes.data ?? [];

  return (
    <div className="space-y-5">
      <Link href={"/dashboard/funding?tab=investors&idea=" + c.idea_id} className="text-sm text-accent hover:underline">Back to all contacts</Link>
      <div>
        <h1 className="text-2xl font-bold text-primary">{c.organization}</h1>
        <p className="text-sm text-muted-foreground">
          {TYPE_LABEL[c.investor_type as InvestorType]} · {STATUS_LABEL[c.status as ContactStatus]}
          {c.contact_name ? " · " + c.contact_name : ""}{c.role ? ", " + c.role : ""}
        </p>
      </div>

      <section className="space-y-1 rounded-2xl border border-border bg-background p-5 text-sm">
        <p><span className="text-muted-foreground">Email:</span> {c.email ?? "none recorded"}</p>
        <p><span className="text-muted-foreground">LinkedIn:</span> {c.linkedin_url ? <a className="text-accent hover:underline" href={c.linkedin_url} target="_blank" rel="noopener noreferrer">{c.linkedin_url}</a> : "none recorded"}</p>
        <p><span className="text-muted-foreground">Source page:</span> <a className="text-accent hover:underline" href={c.source_url} target="_blank" rel="noopener noreferrer">{c.source_url}</a></p>
        {c.focus_notes && <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Notes on what they invest in:</span> {c.focus_notes}</p>}
      </section>

      {(mRes.error || eRes.error) && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Could not load all data. Make sure the investor outreach migration has been run.</p>}

      <DraftPanel contactId={id} hasEmail={Boolean(c.email)} linkedin={(c.linkedin_url as string | null) ?? null} messages={(mRes.data ?? []) as MessageRow[]}
        emailReady={emailConfigured() && adminConfigured()} aiReady={aiConfigured()} blocked={blocked} userEmail={user.email ?? "your email"} />

      {!blocked && <ReplyForm contactId={id} />}
      <ContactTools contactId={id} blocked={blocked} />

      <section className="space-y-2 rounded-2xl border border-border bg-background p-5">
        <h2 className="text-lg font-semibold text-primary">History</h2>
        {events.length === 0 ? <p className="text-sm text-muted-foreground">Nothing recorded yet.</p> : (
          <ul className="space-y-3 text-sm">
            {events.map((e) => (
              <li key={e.id as string} className="border-l-2 border-accent pl-3">
                <p className="font-medium">{KIND[e.kind as string] ?? e.kind}{e.outcome ? ": " + OUTCOME_LABEL[e.outcome as Outcome] : ""}{e.channel ? " (" + e.channel + ")" : ""}</p>
                {e.content && <p className="whitespace-pre-wrap text-muted-foreground">{e.content}</p>}
                <p className="text-xs text-muted-foreground">{new Date(e.created_at as string).toLocaleString("en-IN")}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
