"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createTaskAction, toggleTaskAction, updateTaskAction, deleteTaskAction } from "@/app/dashboard/action-plan/actions";
import { formatDue, isOverdue } from "@/lib/dates";
import { cn } from "@/lib/utils";

export type TaskRow = { id: string; title: string; notes: string | null; due_date: string | null; status: "todo" | "done" };
type R = { error?: string };

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function TaskManager({ ideaId, tasks, today }: { ideaId: string; tasks: TaskRow[]; today: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", due: "", notes: "" });
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  function run(fn: () => Promise<R>, onOk?: () => void) {
    setError("");
    startTransition(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else onOk?.();
      router.refresh();
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    run(() => createTaskAction(ideaId, { title, dueDate: due, notes }), () => { setTitle(""); setDue(""); setNotes(""); });
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-background p-4">
        <div className="mb-1 flex justify-between text-sm">
          <span className="font-medium text-primary">Task progress</span>
          <span>{done} of {total} done ({pct}%)</span>
        </div>
        <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-accent" style={{ width: pct + "%" }} /></div>
      </div>

      <form onSubmit={add} className="space-y-3 rounded-2xl border border-border bg-background p-4">
        <p className="text-sm font-medium text-primary">Add a task</p>
        <input className={inputCls} placeholder="e.g. Call three packaging suppliers" value={title} maxLength={200}
          onChange={(e) => setTitle(e.target.value)} aria-label="Task title" />
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="new-due" className="mb-1 block text-xs text-muted-foreground">Deadline (optional)</label>
            <input id="new-due" type="date" className={inputCls} value={due} onChange={(e) => setDue(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="new-notes" className="mb-1 block text-xs text-muted-foreground">Notes (optional)</label>
            <input id="new-notes" className={inputCls} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <Button type="submit" variant="accent" disabled={pending || !title.trim()}>{pending ? "Saving…" : "Add task"}</Button>
      </form>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {total === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No tasks yet. Add your first one above, or turn a next step from your business analysis into a task from the dashboard.
        </p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((t) => {
            const overdue = isOverdue(t.due_date, t.status, today);
            return (
              <li key={t.id} className="rounded-xl border border-border bg-background p-3">
                {editing === t.id ? (
                  <div className="space-y-2">
                    <input className={inputCls} value={draft.title} maxLength={200} aria-label="Task title"
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input type="date" className={inputCls} value={draft.due} aria-label="Deadline"
                        onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
                      <input className={cn(inputCls, "sm:col-span-2")} value={draft.notes} maxLength={2000} aria-label="Notes"
                        placeholder="Notes" onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="accent" disabled={pending}
                        onClick={() => run(() => updateTaskAction(t.id, { title: draft.title, dueDate: draft.due, notes: draft.notes }), () => setEditing(null))}>
                        Save
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3">
                    <input type="checkbox" className="mt-1 h-4 w-4" checked={t.status === "done"} disabled={pending}
                      aria-label={"Mark done: " + t.title}
                      onChange={(e) => run(() => toggleTaskAction(t.id, e.target.checked))} />
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-sm font-medium", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</p>
                      {t.due_date && (
                        <p className={cn("text-xs", overdue ? "font-medium text-red-700" : "text-muted-foreground")}>
                          {overdue ? "Overdue: " : "Due: "}{formatDue(t.due_date)}
                        </p>
                      )}
                      {t.notes && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{t.notes}</p>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost"
                        onClick={() => { setEditing(t.id); setDraft({ title: t.title, due: t.due_date ?? "", notes: t.notes ?? "" }); }}>
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" disabled={pending}
                        onClick={() => { if (window.confirm("Delete this task? This cannot be undone.")) run(() => deleteTaskAction(t.id)); }}>
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
