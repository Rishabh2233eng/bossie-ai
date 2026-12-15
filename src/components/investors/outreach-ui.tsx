"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  addContactAction, addFromSourceAction, generateDraftAction, updateMessageAction, sendEmailAction, markManualAction,
  logReplyAction, setStatusAction, addNoteAction, deleteContactAction,
} from "@/app/dashboard/investors/actions";
import { TYPES, TYPE_LABEL, OUTCOMES, OUTCOME_LABEL, LIMITS } from "@/lib/outreach/core";
import { cn } from "@/lib/utils";

type R = { error?: string; message?: string; id?: string };
const inp = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";
const box = "space-y-3 rounded-2xl border border-border bg-background p-5";

function Msg({ r }: { r: R | null }) {
  if (!r) return null;
  if (r.error) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{r.error}</p>;
  if (r.message) return <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{r.message}</p>;
  return null;
}

function useRun() {
  const router = useRouter();
  const [res, setRes] = useState<R | null>(null);
  const [pending, start] = useTransition();
  function run(fn: () => Promise<R>, then?: (r: R) => void) {
    setRes(null);
    start(async () => { const r = await fn(); setRes(r); if (!r.error) then?.(r); router.refresh(); });
  }
  return { res, pending, run };
}

export function AddContactForm({ ideaId }: { ideaId: string }) {
  const [v, setV] = useState({ organization: "", contact_name: "", role: "", investor_type: "angel", focus_notes: "", website_url: "", source_url: "", email: "", linkedin_url: "" });
  const { res, pending, run } = useRun();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <form className={box} onSubmit={(e) => { e.preventDefault(); run(() => addContactAction(ideaId, v), () => setV({ ...v, organization: "", contact_name: "", role: "", focus_notes: "", website_url: "", source_url: "", email: "", linkedin_url: "" })); }}>
      <h2 className="text-lg font-semibold text-primary">Add an investor or programme</h2>
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Only add people and organizations you found on their own website or another public page meant for contact. Always paste that page as the source. Never guess an email address. Do not contact anyone who asked not to be contacted.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-org">Organization or firm *</label><input id="oc-org" className={inp} value={v.organization} onChange={set("organization")} maxLength={150} required /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-type">Type *</label>
          <select id="oc-type" className={inp + " h-10"} value={v.investor_type} onChange={set("investor_type")}>{TYPES.map((t) => (<option key={t} value={t}>{TYPE_LABEL[t]}</option>))}</select></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-name">Contact name</label><input id="oc-name" className={inp} value={v.contact_name} onChange={set("contact_name")} maxLength={100} /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-role">Role</label><input id="oc-role" className={inp} value={v.role} onChange={set("role")} maxLength={100} /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-email">Email (only if published for contact)</label><input id="oc-email" type="email" className={inp} value={v.email} onChange={set("email")} /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-li">LinkedIn profile or company page</label><input id="oc-li" className={inp} value={v.linkedin_url} onChange={set("linkedin_url")} placeholder="https://www.linkedin.com/in/..." /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-web">Website</label><input id="oc-web" className={inp} value={v.website_url} onChange={set("website_url")} placeholder="https://" /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="oc-src">Page where you found this contact *</label><input id="oc-src" className={inp} value={v.source_url} onChange={set("source_url")} placeholder="https://" required /></div>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium" htmlFor="oc-notes">What they invest in (copy from their own page)</label>
        <textarea id="oc-notes" rows={3} maxLength={1000} className={inp} value={v.focus_notes} onChange={set("focus_notes")} />
        <p className="mt-1 text-[11px] text-muted-foreground">The AI personalises the message only from these notes. If you leave them empty, the message stays general and will not claim to know their focus.</p>
      </div>
      <Msg r={res} />
      <Button type="submit" variant="accent" disabled={pending}>{pending ? "Saving…" : "Add contact"}</Button>
    </form>
  );
}

export function FromListings({ ideaId, sources }: { ideaId: string; sources: { id: string; organization: string; name: string }[] }) {
  const { res, pending, run } = useRun();
  if (sources.length === 0) return null;
  return (
    <section className={box}>
      <h2 className="text-lg font-semibold text-primary">From verified funding listings</h2>
      <p className="text-sm text-muted-foreground">These were checked by an administrator against an official source.</p>
      <ul className="space-y-2">
        {sources.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{s.organization} <span className="text-muted-foreground">· {s.name}</span></span>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => addFromSourceAction(ideaId, s.id))}>Add</Button>
          </li>
        ))}
      </ul>
      <Msg r={res} />
    </section>
  );
}

export type MessageRow = { id: string; channel: string; subject: string | null; body: string; status: string; error: string | null; sent_at: string | null };
const CHANNEL: Record<string, string> = { email: "Email", linkedin_note: "LinkedIn connection note", linkedin_message: "LinkedIn follow-up message" };

function MessageCard({ m, hasEmail, linkedin, emailReady, blocked, userEmail }: { m: MessageRow; hasEmail: boolean; linkedin: string | null; emailReady: boolean; blocked: boolean; userEmail: string }) {
  const [subject, setSubject] = useState(m.subject ?? "");
  const [body, setBody] = useState(m.body);
  const [ok, setOk] = useState(false);
  const [copied, setCopied] = useState(false);
  const { res, pending, run } = useRun();
  const draft = m.status === "draft";
  const isEmail = m.channel === "email";
  const dirty = subject !== (m.subject ?? "") || body !== m.body;
  const label = m.status === "sent" ? "Sent through " + "the email service" : m.status === "manual_sent" ? "Sent by you" : m.status === "sending" ? "Sending…" : "Draft";
  return (
    <div className={box}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-primary">{CHANNEL[m.channel]}</h3>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", draft ? "bg-amber-50 text-amber-900" : "bg-green-50 text-green-800")}>{label}{m.sent_at ? " · " + new Date(m.sent_at).toLocaleDateString("en-IN") : ""}</span>
      </div>
      {isEmail && <input className={inp} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} disabled={!draft} aria-label="Subject" />}
      <textarea className={inp} rows={isEmail ? 9 : m.channel === "linkedin_note" ? 4 : 6} value={body} onChange={(e) => setBody(e.target.value)} disabled={!draft} aria-label={CHANNEL[m.channel]} />
      {m.channel === "linkedin_note" && <p className={cn("text-xs", body.length > LIMITS.noteChars ? "text-red-700" : "text-muted-foreground")}>{body.length} / {LIMITS.noteChars} characters</p>}
      {m.error && <p className="text-xs text-red-700">{m.error}</p>}
      {draft && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={pending || !dirty} onClick={() => run(() => updateMessageAction(m.id, subject, body))}>Save edits</Button>
            {!isEmail && <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(body).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}>{copied ? "Copied" : "Copy text"}</Button>}
            {!isEmail && linkedin && <Button asChild size="sm" variant="outline"><a href={linkedin} target="_blank" rel="noopener noreferrer">Open LinkedIn profile</a></Button>}
          </div>
          {isEmail && hasEmail && !blocked && (
            <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ok} onChange={(e) => setOk(e.target.checked)} />
                <span>I have read this message, everything in it is true, and I found this address on a public page meant for contact. Replies will come to {userEmail}.</span></label>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="accent" disabled={pending || !ok || dirty || !emailReady} onClick={() => run(() => sendEmailAction(m.id, ok))}>{pending ? "Sending…" : "Send email"}</Button>
                <Button size="sm" variant="outline" disabled={pending || !ok || dirty} onClick={() => run(() => markManualAction(m.id, ok))}>I sent it myself</Button>
              </div>
              {dirty && <p className="text-xs text-amber-800">Save your edits first.</p>}
              {!emailReady && <p className="text-xs text-amber-800">Email sending is not set up on this server. Copy the text and send it yourself, then press "I sent it myself".</p>}
            </div>
          )}
          {isEmail && !hasEmail && <p className="text-xs text-muted-foreground">No email address for this contact. Use LinkedIn or the organization&apos;s official contact page instead.</p>}
          {!isEmail && !blocked && (
            <div className="space-y-2 rounded-xl bg-muted p-3 text-sm">
              <p className="text-xs text-muted-foreground">LinkedIn does not allow automated messages, so paste this in LinkedIn yourself, then record it here.</p>
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>I sent this on LinkedIn.</span></label>
              <Button size="sm" variant="accent" disabled={pending || !ok || dirty} onClick={() => run(() => markManualAction(m.id, ok))}>Record as sent</Button>
            </div>
          )}
          {blocked && <p className="text-xs text-red-700">This contact asked not to be contacted again.</p>}
          <Msg r={res} />
        </div>
      )}
    </div>
  );
}

export function DraftPanel(p: { contactId: string; hasEmail: boolean; linkedin: string | null; messages: MessageRow[]; emailReady: boolean; aiReady: boolean; blocked: boolean; userEmail: string }) {
  const { res, pending, run } = useRun();
  const hasDrafts = p.messages.some((m) => m.status === "draft");
  return (
    <div className="space-y-4">
      <section className={box}>
        <h2 className="text-lg font-semibold text-primary">Messages</h2>
        <p className="text-sm text-muted-foreground">The AI writes drafts from your real business details and the notes above. Nothing is sent until you approve it.</p>
        <Button variant="accent" disabled={pending || !p.aiReady || p.blocked} onClick={() => {
          if (hasDrafts && !window.confirm("Replace the current drafts, including your edits?")) return;
          run(() => generateDraftAction(p.contactId));
        }}>{pending ? "Writing… this takes up to a minute" : hasDrafts ? "Write new drafts" : "Write drafts with AI"}</Button>
        {!p.aiReady && <p className="text-sm text-amber-800">AI is not configured.</p>}
        <Msg r={res} />
      </section>
      {p.messages.map((m) => (<MessageCard key={m.id + m.status + (m.subject ?? "") + m.body.length} m={m} hasEmail={p.hasEmail} linkedin={p.linkedin} emailReady={p.emailReady} blocked={p.blocked} userEmail={p.userEmail} />))}
    </div>
  );
}

export function ReplyForm({ contactId }: { contactId: string }) {
  const [channel, setChannel] = useState("email");
  const [outcome, setOutcome] = useState("interested");
  const [text, setText] = useState("");
  const { res, pending, run } = useRun();
  return (
    <form className={box} onSubmit={(e) => { e.preventDefault(); if (outcome === "do_not_contact" && !window.confirm("This permanently stops outreach to this contact, and their email address goes on the opt-out list for all users. Continue?")) return; run(() => logReplyAction(contactId, channel, text, outcome), () => setText("")); }}>
      <h2 className="text-lg font-semibold text-primary">Log a reply</h2>
      <p className="text-sm text-muted-foreground">Replies reach your own inbox or LinkedIn, so record them here to keep the history complete.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="mb-1 block text-xs font-medium" htmlFor="rp-ch">Where did it come from?</label>
          <select id="rp-ch" className={inp + " h-10"} value={channel} onChange={(e) => setChannel(e.target.value)}><option value="email">Email</option><option value="linkedin">LinkedIn</option><option value="other">Other</option></select></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor="rp-out">What did they say?</label>
          <select id="rp-out" className={inp + " h-10"} value={outcome} onChange={(e) => setOutcome(e.target.value)}>{OUTCOMES.map((o) => (<option key={o} value={o}>{OUTCOME_LABEL[o]}</option>))}</select></div>
      </div>
      <textarea className={inp} rows={4} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the reply or summarise it" aria-label="Reply text" />
      <Msg r={res} />
      <Button type="submit" variant="accent" disabled={pending || text.trim().length < 2}>{pending ? "Saving…" : "Record reply"}</Button>
    </form>
  );
}

export function ContactTools({ contactId, blocked }: { contactId: string; blocked: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const { res, pending, run } = useRun();
  return (
    <section className={box}>
      <h2 className="text-lg font-semibold text-primary">Notes and status</h2>
      <div className="flex gap-2">
        <input className={inp} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="Add a private note" aria-label="Note" />
        <Button variant="outline" disabled={pending || note.trim().length < 2} onClick={() => run(() => addNoteAction(contactId, note), () => setNote(""))}>Add</Button>
      </div>
      {!blocked && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setStatusAction(contactId, "no_response"))}>Mark: no response</Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => setStatusAction(contactId, "declined"))}>Mark: declined</Button>
        </div>
      )}
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (window.confirm("Delete this contact and its history? This cannot be undone.")) run(() => deleteContactAction(contactId), () => router.push("/dashboard/investors")); }}>Delete contact</Button>
      <Msg r={res} />
    </section>
  );
}
