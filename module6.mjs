import fs from "node:fs";
import path from "node:path";

const w = (p, c) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, c.replace(/^\n/, ""));
};

/* ---------- DATABASE ---------- */
w("supabase/migrations/0006_tasks_milestones.sql", `
create table public.startup_tasks (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.business_ideas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text check (char_length(notes) <= 2000),
  due_date date,
  status text not null default 'todo' check (status in ('todo','done')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index startup_tasks_idea_idx on public.startup_tasks(idea_id, status, due_date);
create index startup_tasks_user_idx on public.startup_tasks(user_id);
create trigger startup_tasks_updated before update on public.startup_tasks
  for each row execute function public.set_updated_at();

alter table public.startup_tasks enable row level security;

create policy "tasks_owner_all" on public.startup_tasks
  for all using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.business_ideas b where b.id = idea_id and b.user_id = auth.uid()));
create policy "tasks_admin_select" on public.startup_tasks
  for select using (public.is_admin());

grant select, insert, update, delete on public.startup_tasks to authenticated;
`);

/* ---------- PURE LOGIC ---------- */
w("src/lib/dates.ts", `
const TZ = "Asia/Kolkata";

// Today's date in India as YYYY-MM-DD (so deadlines do not flip at the wrong hour on a UTC server).
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isOverdue(due: string | null, status: string, today: string): boolean {
  return status !== "done" && due !== null && due < today;
}

export function formatDue(due: string): string {
  return new Date(due + "T00:00:00Z").toLocaleDateString("en-IN", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  });
}
`);

w("src/lib/validation/task.ts", `
import { z } from "zod";

const realDate = (s: string) => {
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Please enter a task title.").max(200, "Title is too long (max 200 characters)."),
  notes: z.string().trim().max(2000, "Notes are too long (max 2000 characters).").nullable(),
  dueDate: z.string().refine(realDate, "Enter a valid date.").nullable(),
});

export function cleanTaskInput(i: { title?: unknown; notes?: unknown; dueDate?: unknown }) {
  const s = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  return taskSchema.safeParse({
    title: typeof i.title === "string" ? i.title : "",
    notes: s(i.notes),
    dueDate: s(i.dueDate),
  });
}
`);

w("src/lib/dashboard/progress.ts", `
import { MIN_FOR_REPORT } from "@/lib/ai/interview";

export type ProgressState = {
  hasIdea: boolean;
  topicsCovered: number;
  interviewCompleted: boolean;
  hasAnalysis: boolean;
  hasFinancialModel: boolean;
  tasksTotal: number;
  tasksDone: number;
  overdue: number;
  nextTaskTitle: string | null;
};

export type Milestone = { key: string; label: string; done: boolean; path: string };
export type Recommendation = { key: string; title: string; body: string; path: string; cta: string };

// Milestones come from real saved data, not from a separate checklist. Later modules add their own.
export function computeMilestones(s: ProgressState): Milestone[] {
  return [
    { key: "idea", label: "Business idea added", done: s.hasIdea, path: "/dashboard/ideas" },
    { key: "topics", label: "Interview: " + MIN_FOR_REPORT + "+ topics covered", done: s.topicsCovered >= MIN_FOR_REPORT, path: "/dashboard/interview" },
    { key: "interview", label: "Interview completed", done: s.interviewCompleted, path: "/dashboard/interview" },
    { key: "analysis", label: "Business analysis generated", done: s.hasAnalysis, path: "/dashboard/business-analysis" },
    { key: "financials", label: "Financial model saved", done: s.hasFinancialModel, path: "/dashboard/financial-planning" },
    { key: "task", label: "First task completed", done: s.tasksDone >= 1, path: "/dashboard/action-plan" },
  ];
}

export function completionPercent(ms: Milestone[]): number {
  return ms.length ? Math.round((ms.filter((m) => m.done).length / ms.length) * 100) : 0;
}

// Simple fixed rules (not AI): the first one that applies is the recommendation.
export function recommendNext(s: ProgressState): Recommendation {
  if (!s.hasIdea) return { key: "add-idea", title: "Add your business idea", body: "Everything else starts from your idea.", path: "/dashboard/ideas", cta: "Add idea" };
  if (s.topicsCovered < MIN_FOR_REPORT) return { key: "interview", title: "Continue your AI interview", body: "Cover at least " + MIN_FOR_REPORT + " topics so the analysis has enough to work with. You have covered " + s.topicsCovered + ".", path: "/dashboard/interview", cta: "Open interview" };
  if (!s.hasAnalysis) return { key: "analysis", title: "Generate your business analysis", body: "You have given enough information for a first report.", path: "/dashboard/business-analysis", cta: "Generate analysis" };
  if (!s.hasFinancialModel) return { key: "financials", title: "Build your financial model", body: "Turn your assumptions into a 12-month estimate with break-even and funding gap.", path: "/dashboard/financial-planning", cta: "Open financials" };
  if (!s.interviewCompleted) return { key: "finish-interview", title: "Finish your interview", body: "Complete it, then generate a new analysis version for a fuller report.", path: "/dashboard/interview", cta: "Open interview" };
  if (s.overdue > 0) return { key: "overdue", title: "Handle your overdue tasks", body: "You have " + s.overdue + " overdue task(s).", path: "/dashboard/action-plan", cta: "Open action plan" };
  if (s.tasksTotal === 0) return { key: "first-task", title: "Create your first task", body: "Turn the next steps from your analysis into tasks with deadlines.", path: "/dashboard/action-plan", cta: "Open action plan" };
  if (s.nextTaskTitle) return { key: "next-task", title: "Next task: " + s.nextTaskTitle, body: "Keep your plan moving one task at a time.", path: "/dashboard/action-plan", cta: "Open action plan" };
  return { key: "all-done", title: "All tasks are done", body: "Add new tasks, or update your analysis and financial model as you learn more.", path: "/dashboard/action-plan", cta: "Open action plan" };
}

export function sortTasks<T extends { status: string; due_date: string | null; completed_at?: string | null }>(tasks: T[]): T[] {
  const todo = tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      if (a.due_date === b.due_date) return 0;
      if (a.due_date === null) return 1;
      if (b.due_date === null) return -1;
      return a.due_date < b.due_date ? -1 : 1;
    });
  const done = tasks
    .filter((t) => t.status === "done")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  return [...todo, ...done];
}
`);

w("src/lib/dashboard/progress.test.ts", `
import { describe, it, expect } from "vitest";
import { computeMilestones, completionPercent, recommendNext, sortTasks, type ProgressState } from "./progress";
import { todayIST, isOverdue, formatDue } from "../dates";
import { cleanTaskInput } from "../validation/task";

const base: ProgressState = {
  hasIdea: true, topicsCovered: 0, interviewCompleted: false, hasAnalysis: false,
  hasFinancialModel: false, tasksTotal: 0, tasksDone: 0, overdue: 0, nextTaskTitle: null,
};
const s = (o: Partial<ProgressState>): ProgressState => ({ ...base, ...o });

describe("milestones", () => {
  it("starts with only the idea done", () => {
    const m = computeMilestones(base);
    expect(m.filter((x) => x.done).map((x) => x.key)).toEqual(["idea"]);
    expect(completionPercent(m)).toBe(17);
  });
  it("reaches 100% when everything is done", () => {
    const m = computeMilestones(s({ topicsCovered: 9, interviewCompleted: true, hasAnalysis: true, hasFinancialModel: true, tasksDone: 1, tasksTotal: 1 }));
    expect(completionPercent(m)).toBe(100);
  });
  it("needs 8 topics", () => {
    expect(computeMilestones(s({ topicsCovered: 7 })).find((x) => x.key === "topics")?.done).toBe(false);
    expect(computeMilestones(s({ topicsCovered: 8 })).find((x) => x.key === "topics")?.done).toBe(true);
  });
});

describe("recommendNext", () => {
  const ready = { topicsCovered: 8, hasAnalysis: true, hasFinancialModel: true, interviewCompleted: true };
  it("follows the rule order", () => {
    expect(recommendNext(s({ hasIdea: false })).key).toBe("add-idea");
    expect(recommendNext(base).key).toBe("interview");
    expect(recommendNext(s({ topicsCovered: 8 })).key).toBe("analysis");
    expect(recommendNext(s({ topicsCovered: 8, hasAnalysis: true })).key).toBe("financials");
    expect(recommendNext(s({ ...ready, interviewCompleted: false })).key).toBe("finish-interview");
    expect(recommendNext(s({ ...ready, tasksTotal: 3, overdue: 2 })).key).toBe("overdue");
    expect(recommendNext(s({ ...ready })).key).toBe("first-task");
    expect(recommendNext(s({ ...ready, tasksTotal: 2, nextTaskTitle: "Call suppliers" })).key).toBe("next-task");
    expect(recommendNext(s({ ...ready, tasksTotal: 2, tasksDone: 2 })).key).toBe("all-done");
  });
});

describe("sortTasks", () => {
  it("puts open tasks first by due date (undated last), then done newest first, without mutating", () => {
    const input = [
      { id: "a", status: "done", due_date: null, completed_at: "2026-12-01T00:00:00Z" },
      { id: "b", status: "todo", due_date: null },
      { id: "c", status: "todo", due_date: "2026-12-20" },
      { id: "d", status: "todo", due_date: "2026-12-10" },
      { id: "e", status: "done", due_date: null, completed_at: "2026-12-05T00:00:00Z" },
    ];
    const copy = [...input];
    expect(sortTasks(input).map((t) => t.id)).toEqual(["d", "c", "b", "e", "a"]);
    expect(input).toEqual(copy);
  });
});

describe("dates", () => {
  it("uses the India date, not the UTC date", () => {
    expect(todayIST(new Date("2026-12-05T20:00:00Z"))).toBe("2026-12-06");
    expect(todayIST(new Date("2026-12-05T10:00:00Z"))).toBe("2026-12-05");
  });
  it("flags only open tasks that are past due", () => {
    expect(isOverdue("2026-12-01", "todo", "2026-12-06")).toBe(true);
    expect(isOverdue("2026-12-06", "todo", "2026-12-06")).toBe(false);
    expect(isOverdue("2026-12-01", "done", "2026-12-06")).toBe(false);
    expect(isOverdue(null, "todo", "2026-12-06")).toBe(false);
  });
  it("formats a due date", () => {
    const f = formatDue("2026-12-06");
    expect(f).toContain("2026");
    expect(f).toContain("Dec");
  });
});

describe("cleanTaskInput", () => {
  it("accepts a title with optional fields empty", () => {
    const r = cleanTaskInput({ title: "  Call suppliers ", notes: "", dueDate: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.title).toBe("Call suppliers");
      expect(r.data.notes).toBeNull();
      expect(r.data.dueDate).toBeNull();
    }
  });
  it("rejects blank titles, long titles and impossible dates", () => {
    expect(cleanTaskInput({ title: "   " }).success).toBe(false);
    expect(cleanTaskInput({ title: "a".repeat(201) }).success).toBe(false);
    expect(cleanTaskInput({ title: "x", dueDate: "2026-02-31" }).success).toBe(false);
    expect(cleanTaskInput({ title: "x", dueDate: "tomorrow" }).success).toBe(false);
    expect(cleanTaskInput({ title: "x", dueDate: "2026-12-31" }).success).toBe(true);
  });
});
`);

/* ---------- SHARED IDEA PICKER ---------- */
w("src/lib/ideas/resolve.tsx", `
import Link from "next/link";
import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";

export async function resolveIdea(
  supabase: SupabaseClient, ideaId: string | null, basePath: string, heading: string
): Promise<{ idea?: { id: string; title: string }; node?: ReactNode }> {
  if (!ideaId) {
    const { data } = await supabase
      .from("business_ideas").select("id,title").neq("status", "archived").order("created_at", { ascending: false });
    if (!data || data.length === 0) {
      return {
        node: (
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-primary">{heading}</h1>
            <p className="text-sm text-muted-foreground">Add a business idea first.</p>
            <Button asChild variant="accent"><Link href="/dashboard/ideas">Add an idea</Link></Button>
          </div>
        ),
      };
    }
    if (data.length === 1) redirect(basePath + "?idea=" + data[0].id);
    return {
      node: (
        <div className="space-y-3">
          <h1 className="text-2xl font-bold text-primary">Choose an idea</h1>
          {data.map((i) => (
            <Link key={i.id} href={basePath + "?idea=" + i.id}
              className="block rounded-xl border border-border bg-background p-4 hover:bg-muted">{i.title}</Link>
          ))}
        </div>
      ),
    };
  }
  const { data: idea } = await supabase.from("business_ideas").select("id,title").eq("id", ideaId).maybeSingle();
  if (!idea) notFound();
  return { idea };
}
`);

/* ---------- TASK ACTIONS ---------- */
w("src/app/dashboard/action-plan/actions.ts", `
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { cleanTaskInput } from "@/lib/validation/task";

type Result = { error?: string };
type Input = { title?: unknown; notes?: unknown; dueDate?: unknown };
const MAX_TASKS = 200;
const idSchema = z.string().uuid();

function refresh() {
  revalidatePath("/dashboard", "layout");
}

export async function createTaskAction(ideaId: string, input: Input): Promise<Result> {
  if (!idSchema.safeParse(ideaId).success) return { error: "Idea not found." };
  const parsed = cleanTaskInput(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase, user } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  const { count } = await supabase
    .from("startup_tasks").select("id", { count: "exact", head: true }).eq("idea_id", idea.id);
  if ((count ?? 0) >= MAX_TASKS) return { error: "You have reached the limit of " + MAX_TASKS + " tasks for this idea." };

  const { error } = await supabase.from("startup_tasks").insert({
    idea_id: idea.id, user_id: user.id,
    title: parsed.data.title, notes: parsed.data.notes, due_date: parsed.data.dueDate,
  });
  if (error) return { error: "Could not save the task. Please try again." };
  refresh();
  return {};
}

export async function toggleTaskAction(taskId: string, done: boolean): Promise<Result> {
  if (!idSchema.safeParse(taskId).success) return { error: "Task not found." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("startup_tasks")
    .update({ status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null })
    .eq("id", taskId).select("id");
  if (error || !data || data.length === 0) return { error: "Could not update the task." };
  refresh();
  return {};
}

export async function updateTaskAction(taskId: string, input: Input): Promise<Result> {
  if (!idSchema.safeParse(taskId).success) return { error: "Task not found." };
  const parsed = cleanTaskInput(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("startup_tasks")
    .update({ title: parsed.data.title, notes: parsed.data.notes, due_date: parsed.data.dueDate })
    .eq("id", taskId).select("id");
  if (error || !data || data.length === 0) return { error: "Could not save your changes." };
  refresh();
  return {};
}

export async function deleteTaskAction(taskId: string): Promise<Result> {
  if (!idSchema.safeParse(taskId).success) return { error: "Task not found." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("startup_tasks").delete().eq("id", taskId).select("id");
  if (error || !data || data.length === 0) return { error: "Could not delete the task." };
  refresh();
  return {};
}
`);

/* ---------- TASK UI ---------- */
w("src/components/tasks/task-manager.tsx", `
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
`);

w("src/components/tasks/add-task-button.tsx", `
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createTaskAction } from "@/app/dashboard/action-plan/actions";

export function AddTaskButton({ ideaId, text }: { ideaId: string; text: string }) {
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function add() {
    setError("");
    startTransition(async () => {
      const r = await createTaskAction(ideaId, {
        title: text.slice(0, 200),
        notes: "From your business analysis (AI estimate). Check it before acting: " + text,
        dueDate: null,
      });
      if (r.error) setError(r.error);
      else setAdded(true);
      router.refresh();
    });
  }

  return (
    <span className="ml-2 inline-flex items-center gap-2">
      <Button size="sm" variant="outline" disabled={pending || added} onClick={add}>
        {added ? "Added" : pending ? "Adding…" : "Add to tasks"}
      </Button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
`);

/* ---------- ACTION PLAN PAGE ---------- */
w("src/app/dashboard/action-plan/page.tsx", `
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { resolveIdea } from "@/lib/ideas/resolve";
import { TaskManager, type TaskRow } from "@/components/tasks/task-manager";
import { sortTasks } from "@/lib/dashboard/progress";
import { todayIST } from "@/lib/dates";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Action plan" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const ideaId = typeof sp.idea === "string" ? sp.idea : null;
  const { supabase } = await requireUser();
  const r = await resolveIdea(supabase, ideaId, "/dashboard/action-plan", "Action plan");
  if (!r.idea) return r.node;

  const { data, error } = await supabase
    .from("startup_tasks").select("id,title,notes,due_date,status,completed_at")
    .eq("idea_id", r.idea.id).order("created_at", { ascending: true }).limit(500);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{r.idea.title}: action plan</h1>
        <p className="text-sm text-muted-foreground">Create tasks, set deadlines, add notes and tick them off.</p>
      </div>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Tasks could not be loaded. Make sure the Module 6 database migration has been run.
        </p>
      ) : (
        <TaskManager ideaId={r.idea.id} tasks={sortTasks((data ?? []) as (TaskRow & { completed_at: string | null })[])} today={todayIST()} />
      )}
    </div>
  );
}
`);

/* ---------- DASHBOARD ---------- */
w("src/app/dashboard/page.tsx", `
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AddTaskButton } from "@/components/tasks/add-task-button";
import { answeredCount, CATEGORIES, type Answers } from "@/lib/ai/interview";
import type { Report } from "@/lib/ai/report";
import { EMPTY_INPUTS, project, type Inputs } from "@/lib/finance/calculations";
import { computeMilestones, completionPercent, recommendNext, sortTasks } from "@/lib/dashboard/progress";
import { formatDue, isOverdue, todayIST } from "@/lib/dates";
import { formatINR, cn } from "@/lib/utils";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Dashboard" };

const ratingCls = { low: "bg-red-50 text-red-800", medium: "bg-amber-50 text-amber-900", high: "bg-green-50 text-green-800" };

function Item({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
      {note && <dd className="text-[11px] text-muted-foreground">{note}</dd>}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const wanted = typeof sp.idea === "string" ? sp.idea : null;
  const { supabase, profile } = await requireUser();

  const { data: ideasData } = await supabase
    .from("business_ideas").select("id,title,description").neq("status", "archived").order("created_at", { ascending: false });
  const ideas = ideasData ?? [];
  const idea = ideas.find((i) => i.id === wanted) ?? ideas[0] ?? null;
  const name = profile?.full_name ?? "founder";

  if (!idea) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-primary">Welcome, {name}</h1>
        <Card>
          <CardHeader><CardTitle>Get started</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">You have no business ideas yet. Add one and the AI interview begins.</p>
            <Button asChild variant="accent"><Link href="/dashboard/ideas">Add your first idea</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [ivRes, anRes, fmRes, tkRes] = await Promise.all([
    supabase.from("interviews").select("answers,status").eq("idea_id", idea.id).maybeSingle(),
    supabase.from("business_analyses").select("report,preliminary,created_at,version")
      .eq("idea_id", idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("financial_models").select("inputs").eq("idea_id", idea.id).maybeSingle(),
    supabase.from("startup_tasks").select("id,title,status,due_date,completed_at").eq("idea_id", idea.id).limit(500),
  ]);

  const answers = (ivRes.data?.answers ?? {}) as Answers;
  const topics = answeredCount(answers);
  const tasks = tkRes.data ?? [];
  const today = todayIST();
  const overdue = tasks.filter((t) => isOverdue(t.due_date, t.status, today)).length;
  const pending = sortTasks(tasks).filter((t) => t.status !== "done");
  const report = (anRes.data?.report ?? null) as Report | null;
  const inputs = fmRes.data ? ({ ...EMPTY_INPUTS, ...(fmRes.data.inputs as Partial<Inputs>) } as Inputs) : null;
  const fin = inputs ? project(inputs, "realistic") : null;

  const state = {
    hasIdea: true,
    topicsCovered: topics,
    interviewCompleted: ivRes.data?.status === "completed",
    hasAnalysis: Boolean(anRes.data),
    hasFinancialModel: Boolean(fmRes.data),
    tasksTotal: tasks.length,
    tasksDone: tasks.filter((t) => t.status === "done").length,
    overdue,
    nextTaskTitle: pending[0]?.title ?? null,
  };
  const milestones = computeMilestones(state);
  const percent = completionPercent(milestones);
  const next = recommendNext(state);
  const q = "?idea=" + idea.id;
  const rating = report?.feasibility_rating ?? null;
  const nextSteps = report?.sections?.next_steps?.points?.slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Welcome, {name}</h1>
        {ideas.length > 1 && (
          <p className="mt-1 text-sm text-muted-foreground">
            Showing: {idea.title}. Switch:{" "}
            {ideas.filter((i) => i.id !== idea.id).map((i) => (
              <Link key={i.id} href={"/dashboard?idea=" + i.id} className="mr-2 text-accent hover:underline">{i.title}</Link>
            ))}
          </p>
        )}
      </div>

      {tkRes.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Tasks could not be loaded. Run the Module 6 database migration to enable them.
        </p>
      )}

      <Card>
        <CardHeader><CardTitle>{idea.title}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="line-clamp-3 text-sm text-muted-foreground">{idea.description}</p>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium">Startup completion</span><span>{percent}%</span>
            </div>
            <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-accent" style={{ width: percent + "%" }} /></div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {milestones.filter((m) => m.done).length} of {milestones.length} milestones. This only counts steps that exist in the app today, and more are added as new tools launch.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-accent">
        <CardHeader><CardTitle>Recommended next action</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="font-medium">{next.title}</p>
          <p className="text-sm text-muted-foreground">{next.body}</p>
          <Button asChild variant="accent"><Link href={next.path + q}>{next.cta}</Link></Button>
          <p className="text-[11px] text-muted-foreground">Chosen by simple rules from your progress, not by AI.</p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Milestones</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {milestones.map((m) => (
                <li key={m.key} className="flex items-center gap-2">
                  <span aria-hidden className={cn("flex h-5 w-5 items-center justify-center rounded-full border text-[11px]", m.done ? "border-accent bg-accent text-white" : "border-border")}>
                    {m.done ? "✓" : ""}
                  </span>
                  <Link href={m.path + q} className={cn("hover:underline", m.done ? "text-muted-foreground" : "text-foreground")}>{m.label}</Link>
                  <span className="sr-only">{m.done ? "(done)" : "(not done)"}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Business readiness</CardTitle></CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Item label="Interview coverage" value={topics + " of " + CATEGORIES.length + " topics"} note="From your saved interview answers" />
              <div>
                <dt className="text-xs text-muted-foreground">Feasibility rating</dt>
                <dd className="text-sm font-medium">
                  {rating ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", ratingCls[rating])}>{rating}</span>
                  ) : "Not analysed yet"}
                </dd>
                {rating && <dd className="text-[11px] text-muted-foreground">AI estimate from your latest analysis. Not a verified assessment.</dd>}
              </div>
              <Item
                label="Funding gap (realistic scenario)"
                value={fin ? formatINR(fin.summary.fundingGap) : "No financial model yet"}
                note={fin ? "Estimate from your saved assumptions" : undefined}
              />
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Tasks</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {pending.length === 0 ? (
            <p className="text-muted-foreground">
              {tasks.length === 0 ? "You have no tasks yet." : "No open tasks. Nice work."}
            </p>
          ) : (
            <ul className="space-y-2">
              {pending.slice(0, 5).map((t) => {
                const od = isOverdue(t.due_date, t.status, today);
                return (
                  <li key={t.id} className="flex justify-between gap-3">
                    <span>{t.title}</span>
                    {t.due_date && <span className={cn("shrink-0 text-xs", od ? "font-medium text-red-700" : "text-muted-foreground")}>{od ? "Overdue: " : ""}{formatDue(t.due_date)}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <Button asChild variant="outline" size="sm"><Link href={"/dashboard/action-plan" + q}>Manage tasks</Link></Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Financial overview</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {fin ? (
            <>
              <dl className="grid gap-3 sm:grid-cols-4">
                <Item label="Monthly operating expenses" value={formatINR(fin.summary.monthlyOpex)} />
                <Item label="Month 1 revenue" value={formatINR(fin.months[0].revenue)} />
                <Item label="First profitable month" value={fin.summary.breakEvenMonth ? "Month " + fin.summary.breakEvenMonth : "Not within 12 months"} />
                <Item label="Funding gap" value={formatINR(fin.summary.fundingGap)} />
              </dl>
              <p className="text-[11px] text-muted-foreground">Estimates from your saved assumptions (realistic scenario). Not a forecast or a promise.</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No financial model saved yet.</p>
          )}
          <Button asChild variant="outline" size="sm"><Link href={"/dashboard/financial-planning" + q}>{fin ? "Open financial planning" : "Build your model"}</Link></Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>AI recommendations</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {nextSteps.length === 0 ? (
            <p className="text-muted-foreground">Generate your business analysis to get recommended next steps.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Next steps from your latest analysis (AI estimates, so check them before acting).</p>
              <ul className="space-y-3">
                {nextSteps.map((p, i) => (
                  <li key={i}>{p.text}<AddTaskButton ideaId={idea.id} text={p.text} /></li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Funding opportunities</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Funding discovery is not available yet. When it launches, listings will come only from official sources and admin-verified records.
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Business documents</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            You have no generated documents yet. Your business plan, pitch deck and branding files will appear here once those tools launch.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
`);

fs.rmSync(".next", { recursive: true, force: true });
console.log("Module 6 files written.");