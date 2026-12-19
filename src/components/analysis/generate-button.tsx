"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { generateBatchAction, saveReportAction } from "@/app/dashboard/business-analysis/actions";
import { BATCHES, type Section, type Competitor } from "@/lib/ai/report";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_ATTEMPTS = 6;

export function GenerateButton({
  ideaId, ready, aiReady, hasReport, needed,
}: { ideaId: string; ready: boolean; aiReady: boolean; hasReport: boolean; needed: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    setError("");
    setBusy(true);
    const total = BATCHES.length;
    let sections: Record<string, Section> = {};
    let competitors: Competitor[] = [];
    let rating: unknown = null;
    let model = "";
    try {
      for (const b of BATCHES) {
        let ok = false;
        for (let attempt = 0; attempt < MAX_ATTEMPTS && !ok; attempt++) {
          setStatus("Writing part " + b.id + " of " + total + (attempt ? " (retry " + attempt + ")" : "") + "…");
          const r = await generateBatchAction(ideaId, b.id, sections);
          if (!r.error && r.sections) {
            sections = { ...sections, ...r.sections };
            if (r.competitors && r.competitors.length) competitors = r.competitors;
            if (r.rating) rating = r.rating;
            if (r.model) model = r.model;
            ok = true;
            break;
          }
          if (!r.retryable || attempt === MAX_ATTEMPTS - 1) {
            setError((r.error ?? "Something went wrong.") + " Nothing was saved. Please try again in a minute.");
            return;
          }
          const wait = Math.ceil((Math.min(r.retryAfterMs ?? 15000, 65000) + 1000) / 1000);
          for (let left = wait; left > 0; left--) {
            setStatus("The AI provider asked us to slow down. Continuing in " + left + "s (part " + b.id + " of " + total + ")…");
            await sleep(1000);
          }
        }
      }
      setStatus("Saving your report…");
      const s = await saveReportAction(ideaId, { sections, competitors, rating, model });
      if (s.error) setError(s.error);
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Nothing was saved. Please try again.");
    } finally {
      setBusy(false);
      setStatus("");
      router.refresh();
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="accent" disabled={busy || !ready || !aiReady} onClick={go}>
        {busy ? "Working…" : hasReport ? "Generate a new version" : "Generate business analysis"}
      </Button>
      {busy && (
        <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          {status} Keep this page open. If you leave, this run is lost and nothing is saved.
        </p>
      )}
      {!ready && <p className="text-sm text-muted-foreground">Cover {needed} more interview topic(s) first.</p>}
      {!aiReady && <p className="text-sm text-amber-800">AI is not configured. Check the LLM_ settings in .env.local.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
