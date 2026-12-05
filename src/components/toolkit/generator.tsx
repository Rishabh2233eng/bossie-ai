"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SPECS, type Kind } from "@/lib/toolkit/toolkit";
import { generateToolkitPartAction, saveToolkitAction } from "@/lib/toolkit/actions";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_ATTEMPTS = 6;

export function ToolkitGenerator({
  ideaId, kind, ready, aiReady, hasResult, notReady,
}: { ideaId: string; kind: Kind; ready: boolean; aiReady: boolean; hasResult: boolean; notReady?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    setError("");
    setBusy(true);
    const parts = SPECS[kind].parts;
    let content: Record<string, unknown> = {};
    let model = "";
    try {
      for (const p of parts) {
        let ok = false;
        for (let attempt = 0; attempt < MAX_ATTEMPTS && !ok; attempt++) {
          setStatus("Writing part " + p.id + " of " + parts.length + (attempt ? " (retry " + attempt + ")" : "") + "…");
          const r = await generateToolkitPartAction(ideaId, kind, p.id, content);
          if (!r.error && r.content) {
            content = { ...content, ...r.content };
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
            setStatus("The AI provider asked us to slow down. Continuing in " + left + "s (part " + p.id + " of " + parts.length + ")…");
            await sleep(1000);
          }
        }
      }
      setStatus("Saving…");
      const s = await saveToolkitAction(ideaId, kind, content, model);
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
        {busy ? "Working…" : hasResult ? "Generate a new version" : "Generate " + SPECS[kind].label.toLowerCase()}
      </Button>
      {busy && (
        <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
          {status} Keep this page open. If you leave, this run is lost and nothing is saved.
        </p>
      )}
      {!ready && notReady && <p className="text-sm text-muted-foreground">{notReady}</p>}
      {!aiReady && <p className="text-sm text-amber-800">AI is not configured. Check the LLM_ settings in .env.local.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
