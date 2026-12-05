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
