"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { sendMessageAction, startInterviewAction } from "@/app/dashboard/interview/actions";
import { cn } from "@/lib/utils";

export type Msg = { id: string; role: "user" | "assistant"; content: string };

export function ChatWindow({ ideaId, messages, aiReady }: { ideaId: string; messages: Msg[]; aiReady: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, pendingText]);

  function run(fn: () => Promise<{ error?: string }>, shown: string | null, restore?: string) {
    setError("");
    startTransition(async () => {
      setPendingText(shown);
      const r = await fn();
      if (r.error) {
        setError(r.error);
        if (restore) setInput(restore);
      }
      setPendingText(null);
      router.refresh();
    });
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || pending) return;
    setInput("");
    run(() => sendMessageAction(ideaId, text), text, text);
  }

  return (
    <div className="flex h-[70vh] flex-col rounded-2xl border border-border bg-background">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && pendingText === null && (
          <div className="py-10 text-center">
            <p className="mb-4 text-sm text-muted-foreground">Ready when you are. The AI will ask one question at a time.</p>
            <Button variant="accent" disabled={pending || !aiReady} onClick={() => run(() => startInterviewAction(ideaId), null)}>
              Start interview
            </Button>
          </div>
        )}
        {messages.map((m) => (
          <Bubble key={m.id} role={m.role} text={m.content} />
        ))}
        {pendingText && <Bubble role="user" text={pendingText} />}
        {pending && <p className="text-xs text-muted-foreground">The AI is thinking…</p>}
        <div ref={bottom} />
      </div>
      <div className="border-t border-border p-3">
        {!aiReady && (
          <p className="mb-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            AI is not configured. Add LLM_BASE_URL, LLM_API_KEY and LLM_MODEL to .env.local, then restart the server.
          </p>
        )}
        {error && <p role="alert" className="mb-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <form onSubmit={send} className="flex gap-2">
          <textarea
            value={input} onChange={(e) => setInput(e.target.value)} rows={2} maxLength={3000}
            disabled={pending || !aiReady || messages.length === 0}
            placeholder={messages.length === 0 ? "Start the interview first" : "Type your answer…"}
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
          />
          <Button type="submit" variant="accent" disabled={pending || !input.trim() || !aiReady}>Send</Button>
        </form>
      </div>
    </div>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }) {
  return (
    <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl p-3 text-sm",
      role === "user" ? "ml-auto rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted")}>
      {text}
    </div>
  );
}
