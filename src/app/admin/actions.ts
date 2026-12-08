"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth/guards";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { parsePlanForm, parseFaqForm, parseAboutForm } from "@/lib/validation/admin";
import type { ActionState } from "@/types";

type Result = { error?: string; message?: string };
const idSchema = z.string().uuid();

async function audit(supabase: SupabaseClient, actor: string, action: string, entityType: string, entityId: string | null, meta: Record<string, unknown>) {
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: actor, action, entity_type: entityType, entity_id: entityId, metadata: meta,
  });
  if (error) console.error("Audit log failed:", error.message);
}

export async function suspendUserAction(userId: string, suspend: boolean, reason: string): Promise<Result> {
  if (!idSchema.safeParse(userId).success) return { error: "User not found." };
  const { supabase, user } = await requireAdmin();
  if (userId === user.id) return { error: "You cannot suspend your own account." };
  if (!adminConfigured()) return { error: "The Supabase service key is not set, so accounts cannot be suspended. Add SUPABASE_SERVICE_ROLE_KEY to .env.local." };

  const { data: target } = await supabase.from("profiles").select("id,email").eq("id", userId).maybeSingle();
  if (!target) return { error: "User not found." };
  if (suspend) {
    const { data: roles } = await supabase.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").limit(1);
    if (roles && roles.length > 0) return { error: "Remove this person's admin access before suspending them." };
  }

  const why = suspend && typeof reason === "string" ? reason.trim().slice(0, 300) : "";
  const { data, error } = await adminClient()
    .from("profiles")
    .update({ suspended: suspend, suspended_at: suspend ? new Date().toISOString() : null, suspended_reason: suspend ? why || null : null })
    .eq("id", userId).select("id");
  if (error || !data || data.length === 0) {
    console.error("Suspend failed:", error?.message);
    return { error: "Could not update the account. Make sure the Module 10 migration has been run." };
  }
  await audit(supabase, user.id, suspend ? "user.suspend" : "user.reactivate", "user", userId, { email: target.email, reason: why || null });
  revalidatePath("/admin/users");
  return { message: suspend ? "Account suspended." : "Account reactivated." };
}

export async function setAdminAction(userId: string, makeAdmin: boolean): Promise<Result> {
  if (!idSchema.safeParse(userId).success) return { error: "User not found." };
  const { supabase, user } = await requireAdmin();
  if (userId === user.id) return { error: "You cannot change your own admin access." };
  const { data: target } = await supabase.from("profiles").select("id,email").eq("id", userId).maybeSingle();
  if (!target) return { error: "User not found." };

  if (makeAdmin) {
    const { error } = await supabase.from("user_roles").upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
    if (error) return { error: "Could not grant admin access." };
  } else {
    const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", "admin");
    if (error) return { error: "Could not remove admin access." };
    await supabase.from("user_roles").upsert({ user_id: userId, role: "user" }, { onConflict: "user_id,role", ignoreDuplicates: true });
  }
  await audit(supabase, user.id, makeAdmin ? "user.make_admin" : "user.remove_admin", "user", userId, { email: target.email });
  revalidatePath("/admin/users");
  return { message: makeAdmin ? "Admin access granted." : "Admin access removed." };
}

export async function updatePlanAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireAdmin();
  const rawCode = fd.get("code");
  const code = typeof rawCode === "string" ? rawCode : "";
  if (!/^[a-z_]{1,30}$/.test(code)) return { error: "Unknown plan." };
  const parsed = parsePlanForm(fd, code);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const { data: before } = await supabase
    .from("plans").select("price_inr,max_ideas,ai_messages_per_day,reports_per_day,active").eq("code", code).maybeSingle();
  if (!before) return { error: "Plan not found." };

  const { data, error } = await supabase.from("plans").update({
    name: d.name, tagline: d.tagline, price_inr: d.price_inr, max_ideas: d.max_ideas,
    ai_messages_per_day: d.ai_messages_per_day, reports_per_day: d.reports_per_day, active: d.active, feature_list: d.feature_list,
  }).eq("code", code).select("code");
  if (error || !data || data.length === 0) return { error: "Could not save the plan." };

  await audit(supabase, user.id, "plan.update", "plan", code, {
    before, after: { price_inr: d.price_inr, max_ideas: d.max_ideas, ai_messages_per_day: d.ai_messages_per_day, reports_per_day: d.reports_per_day, active: d.active },
  });
  revalidatePath("/admin/system-settings");
  revalidatePath("/pricing");
  revalidatePath("/dashboard/billing");
  return { success: "Saved. Limits and prices apply to everyone straight away." };
}

async function saveContent(key: "faq" | "about", value: unknown): Promise<ActionState> {
  const { supabase, user } = await requireAdmin();
  const { error } = await supabase.from("site_content").upsert({ key, value, updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) return { error: "Could not save. Make sure the Module 10 migration has been run." };
  await audit(supabase, user.id, "content.update", "content", key, {});
  revalidatePath("/", "layout");
  return { success: "Saved. The public pages show the new text now." };
}

export async function saveFaqAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const r = parseFaqForm(fd);
  if (!r.ok) return { error: r.error };
  return saveContent("faq", r.items);
}

export async function saveAboutAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const r = parseAboutForm(fd);
  if (!r.ok) return { error: r.error };
  return saveContent("about", r.paragraphs);
}

export async function resetContentAction(key: string): Promise<Result> {
  if (key !== "faq" && key !== "about") return { error: "Unknown content." };
  const { supabase, user } = await requireAdmin();
  const { error } = await supabase.from("site_content").delete().eq("key", key);
  if (error) return { error: "Could not reset." };
  await audit(supabase, user.id, "content.reset", "content", key, {});
  revalidatePath("/", "layout");
  revalidatePath("/admin/content");
  return { message: "Reset to the default text." };
}

export async function resolveErrorAction(id: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return { error: "Not found." };
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("error_logs").update({ resolved: true }).eq("id", id);
  if (error) return { error: "Could not update." };
  revalidatePath("/admin/errors");
  return {};
}

export async function clearResolvedErrorsAction(): Promise<Result> {
  const { supabase, user } = await requireAdmin();
  const { error } = await supabase.from("error_logs").delete().eq("resolved", true);
  if (error) return { error: "Could not clear." };
  await audit(supabase, user.id, "errors.clear_resolved", "error_log", null, {});
  revalidatePath("/admin/errors");
  return { message: "Resolved entries cleared." };
}
