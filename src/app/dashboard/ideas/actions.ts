"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { ideaSchema } from "@/lib/validation/idea";
import { getEntitlements } from "@/lib/billing/entitlements";
import type { ActionState } from "@/types";

export async function createIdeaAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const parsed = ideaSchema.safeParse({
    title: String(fd.get("title") ?? ""),
    description: String(fd.get("description") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const ent = await getEntitlements(supabase, user.id);
  const { count } = await supabase
    .from("business_ideas").select("id", { count: "exact", head: true }).neq("status", "archived");
  if ((count ?? 0) >= ent.maxIdeas) {
    return { error: "Your " + ent.planName + " plan allows " + ent.maxIdeas + " active idea" + (ent.maxIdeas === 1 ? "" : "s") + ". Archive one or upgrade on the Billing page." };
  }

  const { data, error } = await supabase
    .from("business_ideas")
    .insert({ user_id: user.id, title: parsed.data.title, description: parsed.data.description, status: "interviewing" })
    .select("id").single();
  if (error || !data) return { error: "Could not save your idea. Please try again." };
  redirect("/dashboard/interview?idea=" + data.id);
}

export async function archiveIdeaAction(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id") ?? "");
  if (!id) return;
  await supabase.from("business_ideas").update({ status: "archived" }).eq("id", id);
  revalidatePath("/dashboard", "layout");
}
