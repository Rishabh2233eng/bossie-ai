"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CATEGORIES, MIN_FOR_REPORT, answeredCount, progressOf, type Answers } from "@/lib/ai/interview";
import { updateAnswerAction, finishInterviewAction } from "@/app/dashboard/interview/actions";

export function AnswersPanel({ ideaId, answers, completed }: { ideaId: string; answers: Answers; completed: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const count = answeredCount(answers);
  const progress = progressOf(answers);

  function save(key: string) {
    setError("");
    startTransition(async () => {
      const r = await updateAnswerAction(ideaId, key, draft);
      if (r.error) setError(r.error);
      else setEditing(null);
      router.refresh();
    });
  }

  function finish() {
    setError("");
    startTransition(async () => {
      const r = await finishInterviewAction(ideaId);
      if (r.error) setError(r.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-background p-4">
      <div>
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-medium">Interview progress</span><span>{progress}%</span>
        </div>
        <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-accent" style={{ width: progress + "%" }} /></div>
        <p className="mt-1 text-xs text-muted-foreground">{count} of {CATEGORIES.length} topics covered</p>
      </div>

      <ul className="space-y-3">
        {CATEGORIES.map((c) => {
          const a = answers[c.key];
          return (
            <li key={c.key} className="text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-primary">{c.label}</span>
                {editing !== c.key && (
                  <button className="text-xs text-accent hover:underline" onClick={() => { setEditing(c.key); setDraft(a ?? ""); }}>
                    {a ? "Edit" : "Add"}
                  </button>
                )}
              </div>
              {editing === c.key ? (
                <div className="mt-1 space-y-2">
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} maxLength={600}
                    className="w-full rounded-lg border border-border px-2 py-1 text-sm" />
                  <div className="flex gap-2">
                    <Button size="sm" variant="accent" disabled={pending} onClick={() => save(c.key)}>Save</Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <p className={a ? "text-muted-foreground" : "text-xs italic text-muted-foreground"}>{a ?? "Not covered yet"}</p>
              )}
            </li>
          );
        })}
      </ul>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {completed ? (
        <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
          Interview marked complete. Open the Analysis page from the menu to generate your report. You can still keep chatting or edit answers.
        </p>
      ) : (
        <Button variant="accent" className="w-full" disabled={pending || count < MIN_FOR_REPORT} onClick={finish}>
          {count < MIN_FOR_REPORT ? "Cover " + (MIN_FOR_REPORT - count) + " more topics to finish" : "Finish interview"}
        </Button>
      )}
    </div>
  );
}
