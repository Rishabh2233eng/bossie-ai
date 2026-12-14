"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { deleteRecordingAction, deleteAllRecordingsAction, generateReviewAction } from "@/app/dashboard/interview/video-actions";
import { formatClock } from "@/lib/interview/video";
import type { Review } from "@/lib/interview/review";
import { cn } from "@/lib/utils";

export type LogMessage = { id: string; role: "user" | "assistant"; content: string };
export type VideoInfo = { id: string; messageId: string | null; duration: number; feedback: string | null; hasFile: boolean };

export function ConversationLog({ messages, videos }: { messages: LogMessage[]; videos: VideoInfo[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const byMessage = new Map(videos.filter((v) => v.messageId).map((v) => [v.messageId as string, v]));
  if (messages.length === 0) return null;

  function remove(id: string) {
    if (!window.confirm("Delete this recording file? Your transcript and answers are kept.")) return;
    setError("");
    start(async () => { const r = await deleteRecordingAction(id); if (r.error) setError(r.error); router.refresh(); });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-background p-5">
      <h2 className="text-lg font-semibold text-primary">Conversation so far</h2>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <ul className="space-y-3">
        {messages.map((m) => {
          const v = m.role === "user" ? byMessage.get(m.id) : undefined;
          return (
            <li key={m.id} className={cn("max-w-[90%] rounded-2xl p-3 text-sm", m.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-muted")}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {v && (
                <div className="mt-2 space-y-1 rounded-xl bg-white/10 p-2 text-xs">
                  <p>Recorded answer, {formatClock(v.duration)}{v.hasFile ? "" : " (recording deleted)"}</p>
                  {v.feedback && <p className="text-white/90"><span className="font-semibold">Feedback on content:</span> {v.feedback}</p>}
                  {v.hasFile && <button type="button" disabled={pending} onClick={() => remove(v.id)} className="underline">Delete recording</button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function DeleteAllRecordings({ count }: { count: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (count === 0 && !msg) return null;
  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" disabled={pending || count === 0} onClick={() => {
        if (window.confirm("Delete all your recording files? Transcripts and interview answers are kept.")) {
          start(async () => { const r = await deleteAllRecordingsAction(); setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: r.message ?? "Done." }); router.refresh(); });
        }
      }}>Delete all my recordings ({count})</Button>
      {msg && <p role="status" className={cn("text-xs", msg.ok ? "text-green-700" : "text-red-700")}>{msg.text}</p>}
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-accent">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{items.map((i, n) => (<li key={n}>{i}</li>))}</ul>
    </div>
  );
}

export function ReviewPanel({ ideaId, review, canGenerate, aiReady }: { ideaId: string; review: Review | null; canGenerate: boolean; aiReady: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-background p-4">
      <h2 className="text-base font-semibold text-primary">Interview review</h2>
      <p className="text-xs text-muted-foreground">An AI review of what you said, based on your answers and transcripts. It does not judge how you look or sound.</p>
      <Button size="sm" variant="accent" disabled={pending || !canGenerate || !aiReady}
        onClick={() => { setError(""); start(async () => { const r = await generateReviewAction(ideaId); if (r.error) setError(r.error); router.refresh(); }); }}>
        {pending ? "Reviewing…" : review ? "Generate a new review" : "Generate interview review"}
      </Button>
      {!canGenerate && <p className="text-xs text-muted-foreground">Cover at least 3 topics first.</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {review && (
        <div className="space-y-3">
          <p className="text-sm">{review.summary}</p>
          <List title="Strengths" items={review.strengths} />
          <List title="Gaps" items={review.gaps} />
          <List title="How to improve" items={review.improvements} />
          <List title="Be ready for these questions" items={review.prepare_for} />
          <p className="text-[11px] text-muted-foreground">AI-generated on {new Date(review.generated_at).toLocaleString("en-IN")}. Treat it as a suggestion.</p>
        </div>
      )}
    </section>
  );
}
