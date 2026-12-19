"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { startDiscoveryAction, analyzeCandidateAction, addCandidatesAction, dismissCandidateAction } from "@/app/dashboard/funding/agent-actions";
import { generateDraftAction, sendEmailAction } from "@/app/dashboard/investors/actions";
import { TYPE_LABEL, type InvestorType } from "@/lib/outreach/core";

export type Candidate = { id: string; organization: string; investor_type: string; email: string | null; linkedin_url: string | null; website_url: string | null; source_url: string; evidence: string | null };
export type QueueItem = { messageId: string; contactId: string; organization: string; email: string; subject: string; body: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const box = "space-y-3 rounded-2xl border border-border bg-background p-5";
const link = "text-accent hover:underline";

export function AgentPanel({ ideaId, candidates, searchReady, aiReady, loadError }: { ideaId: string; candidates: Candidate[]; searchReady: boolean; aiReady: boolean; loadError: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());

  async function wait(ms: number, label: string) {
    const s = Math.ceil((Math.min(ms, 65000) + 1000) / 1000);
    for (let l = s; l > 0; l--) { setStatus(label + " Continuing in " + l + "s…"); await sleep(1000); }
  }

  async function find() {
    setBusy(true); setError(""); setNote(""); setStatus("Searching the web…");
    try {
      const s = await startDiscoveryAction(ideaId);
      if (s.error || !s.ids) { setError(s.error ?? "The search failed."); return; }
      if (s.ids.length === 0) { setNote(s.message ?? "No new pages found."); return; }
      let kept = 0;
      for (let i = 0; i < s.ids.length; i++) {
        for (let a = 0; a < 4; a++) {
          setStatus("Checking page " + (i + 1) + " of " + s.ids.length + "…");
          const r = await analyzeCandidateAction(s.ids[i]);
          if (r.outcome) { if (r.outcome === "suggested") kept++; break; }
          if (!r.retryable) { setError(r.error ?? "Something went wrong."); return; }
          if (a < 3) await wait(r.retryAfterMs ?? 15000, "The AI provider asked us to slow down.");
        }
      }
      setNote("Checked " + s.ids.length + " pages. " + kept + " look like investors or programmes. Review them below.");
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false); setStatus(""); router.refresh();
    }
  }

  async function addAndDraft() {
    setBusy(true); setError(""); setNote("");
    try {
      setStatus("Adding contacts…");
      const a = await addCandidatesAction([...sel]);
      if (a.error || !a.results) { setError(a.error ?? "Could not add them."); return; }
      const ok = a.results.filter((r) => r.contactId);
      const failed = a.results.filter((r) => r.error);
      let drafted = 0;
      const names = new Map(candidates.map((c) => [c.id, c.organization]));
      for (let i = 0; i < ok.length; i++) {
        for (let t = 0; t < 3; t++) {
          setStatus("Writing drafts for " + (names.get(ok[i].id) ?? "contact") + " (" + (i + 1) + " of " + ok.length + ")…");
          const r = await generateDraftAction(ok[i].contactId as string);
          if (!r.error) { drafted++; break; }
          if (/busy/i.test(r.error) && t < 2) { await wait(30000, "The AI provider is busy."); continue; }
          failed.push({ id: ok[i].id, error: names.get(ok[i].id) + ": " + r.error });
          break;
        }
      }
      setSel(new Set());
      setNote("Added " + ok.length + " contact(s), drafts ready for " + drafted + ". Review them in the queue below before anything is sent." +
        (failed.length ? " Problems: " + failed.map((f) => f.error).join(" ") : ""));
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false); setStatus(""); router.refresh();
    }
  }

  async function dismiss(id: string) {
    const r = await dismissCandidateAction(id);
    if (r.error) setError(r.error);
    router.refresh();
  }

  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <section className={box}>
      <h2 className="text-lg font-semibold text-primary">Find investors with AI</h2>
      <p className="text-sm text-muted-foreground">
        The agent searches the public web, opens each page, and keeps only pages that belong to investors or startup programmes. Emails are shown only when printed on the organization&apos;s own website, and only role addresses (like info@ or pitch@). Results can be wrong, so check each one.
      </p>
      <Button variant="accent" disabled={busy || !searchReady || !aiReady || loadError} onClick={find}>{busy ? "Working…" : "Find investors"}</Button>
      {!searchReady && <p className="text-sm text-amber-800">Web search is not set up. Add TAVILY_API_KEY to .env.local and restart the server.</p>}
      {!aiReady && <p className="text-sm text-amber-800">AI is not configured.</p>}
      {loadError && <p role="alert" className="text-sm text-red-700">Could not load results. Make sure the investor agent database migration has been run.</p>}
      {busy && <p role="status" className="rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-900">{status} Keep this page open.</p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {note && <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{note}</p>}

      {candidates.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setSel(sel.size === candidates.length ? new Set() : new Set(candidates.map((c) => c.id)))}>{sel.size === candidates.length ? "Clear selection" : "Select all"}</Button>
            <Button size="sm" variant="accent" disabled={busy || sel.size === 0 || sel.size > 15} onClick={addAndDraft}>Add selected and write drafts ({sel.size})</Button>
          </div>
          <ul className="space-y-3">
            {candidates.map((c) => (
              <li key={c.id} className="rounded-xl border border-border p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <label className="flex min-w-0 items-start gap-2">
                    <input type="checkbox" className="mt-1" checked={sel.has(c.id)} onChange={() => toggle(c.id)} disabled={busy} />
                    <span className="min-w-0">
                      <span className="block font-medium text-primary">{c.organization} <span className="font-normal text-muted-foreground">· {TYPE_LABEL[(c.investor_type as InvestorType) ?? "other"] ?? "Other"}</span></span>
                      <span className="block break-all text-xs text-muted-foreground">{c.email ? "Email on their site: " + c.email : "No public email found. Use their website or LinkedIn."}</span>
                    </span>
                  </label>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => dismiss(c.id)}>Dismiss</Button>
                </div>
                {c.evidence && <p className="mt-2 border-l-2 border-accent pl-3 text-xs italic text-muted-foreground">From their page: &ldquo;{c.evidence}&rdquo;</p>}
                <p className="mt-2 flex flex-wrap gap-3 text-xs">
                  <a className={link} href={c.source_url} target="_blank" rel="noopener noreferrer">Source page</a>
                  {c.website_url && <a className={link} href={c.website_url} target="_blank" rel="noopener noreferrer">Website</a>}
                  {c.linkedin_url && <a className={link} href={c.linkedin_url} target="_blank" rel="noopener noreferrer">LinkedIn company page</a>}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function ReviewQueue({ items, emailReady, userEmail }: { items: QueueItem[]; emailReady: boolean; userEmail: string }) {
  const router = useRouter();
  const [ok, setOk] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<string[]>([]);
  const toggle = (id: string) => setOk((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  if (items.length === 0 && report.length === 0) return null;

  async function sendAll() {
    setBusy(true);
    const lines: string[] = [];
    for (const it of items.filter((i) => ok.has(i.messageId))) {
      const r = await sendEmailAction(it.messageId, true);
      lines.push(it.organization + ": " + (r.error ? "Not sent. " + r.error : "Sent."));
      setReport([...lines]);
      if (r.error && /limit/i.test(r.error)) break;
      await sleep(1200);
    }
    setOk(new Set()); setConfirm(false); setBusy(false); router.refresh();
  }

  return (
    <section className={box}>
      <h2 className="text-lg font-semibold text-primary">Review queue: emails ready to send</h2>
      {items.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground">Read each message, then tick the ones you approve. Open a contact to edit its message. Replies come to {userEmail}.</p>
          <ul className="space-y-2">
            {items.map((i) => (
              <li key={i.messageId} className="rounded-xl border border-border p-3 text-sm">
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" checked={ok.has(i.messageId)} onChange={() => toggle(i.messageId)} disabled={busy} />
                  <span className="min-w-0"><span className="block font-medium text-primary">{i.organization} <span className="font-normal text-muted-foreground">· {i.email}</span></span>
                    <span className="block text-xs text-muted-foreground">Subject: {i.subject}</span></span>
                </label>
                <details className="mt-2"><summary className="cursor-pointer text-xs text-accent">Read the message</summary><p className="mt-2 whitespace-pre-wrap text-xs">{i.body}</p></details>
                <a className={"mt-1 inline-block text-xs " + link} href={"/dashboard/investors/" + i.contactId}>Edit or add more channels</a>
              </li>
            ))}
          </ul>
          <label className="flex items-start gap-2 rounded-xl bg-muted p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
            <span>I have read every message I ticked, everything in them is true about my business, and each address was published for contact on the organization&apos;s own website.</span>
          </label>
          <Button variant="accent" disabled={busy || !confirm || ok.size === 0 || !emailReady} onClick={sendAll}>{busy ? "Sending…" : "Send approved emails (" + ok.size + ")"}</Button>
          {!emailReady && <p className="text-xs text-amber-800">Email sending is not set up on this server. Open a contact to copy the text and send it yourself.</p>}
        </>
      )}
      {report.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{report.map((l, n) => (<li key={n}>{l}</li>))}</ul>}
    </section>
  );
}
