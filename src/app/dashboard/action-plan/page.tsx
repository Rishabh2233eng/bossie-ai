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
