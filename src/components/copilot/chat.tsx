"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { askCopilotAction } from "@/app/dashboard/copilot/actions";
import { cn } from "@/lib/utils";

type M = { role: "user" | "assistant"; content: string };
const STARTERS = ["What should I do first this week?", "What is the biggest risk in my plan?", "How should I price my first offer?", "What should I say to my first customers?"];

export function CopilotChat({ ideaId, aiReady }: { ideaId: string; aiReady: boolean }) {
  const [msgs, setMsgs] = useState<M[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs.length, busy]);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    setError(""); setBusy(true);
    const history = msgs;
    setMsgs((m) => [...m, { role: "user", content: question }]);
    setText("");
    const r = await askCopilotAction(ideaId, history, question);
    setBusy(false);
    if (r.error || !r.answer) { setError(r.error ?? "No answer."); setText(question); setMsgs(history); return; }
    setMsgs((m) => [...m, { role: "assistant", content: r.answer as string }]);
  }

  return (
    <div className="flex h-[70vh] flex-col rounded-2xl border border-border bg-background shadow-[var(--shadow-card)]">
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm text-muted-foreground">Ask anything about your startup. The copilot knows your idea, interview answers, analysis and saved numbers.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {STARTERS.map((s) => (<button key={s} type="button" disabled={!aiReady || busy} onClick={() => void ask(s)} className="rounded-full border border-border px-3 py-1.5 text-xs text-primary transition-colors hover:border-accent hover:bg-accent-soft disabled:opacity-50">{s}</button>))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cn("max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm", m.role === "user" ? "ml-auto bg-accent text-white" : "bg-muted text-primary")}>{m.content}</div>
        ))}
        {busy && <p className="text-xs text-muted-foreground">Thinking…</p>}
        <div ref={end} />
      </div>
      <div className="space-y-2 border-t border-border p-3">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        {!aiReady && <p className="text-xs text-amber-800">AI is not configured.</p>}
        <form onSubmit={(e) => { e.preventDefault(); void ask(text); }} className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={800} disabled={busy || !aiReady} aria-label="Your question" placeholder="Ask a question…"
            className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40" />
          <Button type="submit" variant="accent" disabled={busy || !text.trim() || !aiReady}>Send</Button>
        </form>
        <p className="text-[11px] text-muted-foreground">AI suggestions, not professional advice. Check facts, laws and numbers yourself. Chats are not saved.</p>
      </div>
    </div>
  );
}
