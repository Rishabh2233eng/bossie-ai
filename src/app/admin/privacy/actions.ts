"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { razorpayConfigured, cancelSubscriptionNow, fetchSubscription } from "@/lib/payments/razorpay";
import { logAudit } from "@/lib/audit";
import { RETENTION } from "@/config/privacy";

type Result = { error?: string; message?: string };
const idSchema = z.string().uuid();
const CLOSED = ["completed", "rejected", "cancelled"];

export async function updateRequestAction(id: string, status: string, note: string): Promise<Result> {
  if (!idSchema.safeParse(id).success) return { error: "Request not found." };
  if (!["in_progress", "completed", "rejected"].includes(status)) return { error: "Unknown status." };
  const n = typeof note === "string" ? note.trim().slice(0, 1000) : "";
  if (status === "rejected" && n.length < 5) return { error: "Give a reason for rejecting (at least 5 characters). The person can read it." };

  const { supabase, user } = await requireAdmin();
  const { data: req } = await supabase.from("data_requests").select("id,type,status").eq("id", id).maybeSingle();
  if (!req) return { error: "Request not found." };
  if (CLOSED.includes(req.status as string)) return { error: "This request is already closed." };
  if (req.type === "deletion" && status === "completed") return { error: "Use Delete account to complete a deletion request." };

  const closing = status !== "in_progress";
  const { data, error } = await supabase.from("data_requests").update({
    status, admin_note: n || null,
    resolved_by: closing ? user.id : null, resolved_at: closing ? new Date().toISOString() : null,
  }).eq("id", id).select("id");
  if (error || !data || data.length === 0) return { error: "Could not update the request." };

  await logAudit({ actorId: user.id, action: "privacy.request_" + status, entityType: "data_request", entityId: id, meta: { type: req.type } });
  revalidatePath("/admin/privacy");
  revalidatePath("/dashboard/privacy");
  return { message: "Request updated." };
}

export async function deleteAccountAction(requestId: string, confirm: string): Promise<Result> {
  if (!idSchema.safeParse(requestId).success) return { error: "Request not found." };
  if (confirm !== "DELETE") return { error: "You must type DELETE exactly to confirm." };
  const { supabase, user } = await requireAdmin();
  if (!adminConfigured()) return { error: "The Supabase service key is not set, so accounts cannot be deleted." };

  const { data: req } = await supabase.from("data_requests").select("id,user_id,type,status").eq("id", requestId).maybeSingle();
  if (!req || req.type !== "deletion" || !["open", "in_progress"].includes(req.status as string)) return { error: "This is not an open deletion request." };
  const targetId = req.user_id as string | null;
  if (!targetId) return { error: "This account no longer exists." };
  if (targetId === user.id) return { error: "You cannot delete your own account here." };
  const { data: roles } = await supabase.from("user_roles").select("id").eq("user_id", targetId).eq("role", "admin").limit(1);
  if (roles && roles.length > 0) return { error: "Remove this person's admin access first." };

  const admin = adminClient();
  const { data: sub } = await admin.from("subscriptions").select("razorpay_subscription_id,status").eq("user_id", targetId).maybeSingle();
  const subId = sub?.razorpay_subscription_id as string | null | undefined;
  if (subId && !["cancelled", "completed", "expired", "created"].includes(sub?.status as string)) {
    if (!razorpayConfigured()) return { error: "This person has a live subscription but Razorpay is not configured. Cancel it in the Razorpay dashboard first, then try again." };
    try {
      await cancelSubscriptionNow(subId);
    } catch (e) {
      let stillLive = true;
      try {
        const live = await fetchSubscription(subId);
        stillLive = !["cancelled", "completed", "expired"].includes(live.status ?? "");
      } catch {
        stillLive = true;
      }
      if (stillLive) {
        console.error("Subscription cancel before deletion failed:", e instanceof Error ? e.message : e);
        return { error: "Could not cancel this person's Razorpay subscription, so nothing was deleted. Cancel it in the Razorpay dashboard and try again." };
      }
    }
  }

  // Remove free-text the person wrote in their requests before the account goes
  await admin.from("data_requests").update({ details: null }).eq("user_id", targetId);
  for (let i = 0; i < 10; i++) {
    const files = await admin.storage.from("interview-videos").list(targetId, { limit: 1000 });
    if (files.error) {
      if (/not found/i.test(files.error.message)) break;
      return { error: "Could not check this person's recordings, so nothing was deleted. Try again." };
    }
    const names = (files.data ?? []).map((f) => targetId + "/" + f.name);
    if (names.length === 0) break;
    const rm = await admin.storage.from("interview-videos").remove(names);
    if (rm.error) return { error: "Could not delete this person's recordings, so the account was not deleted. Try again." };
  }
  const { error } = await admin.auth.admin.deleteUser(targetId);
  if (error) {
    console.error("Account deletion failed:", error.message);
    return { error: "The account could not be deleted. Nothing else was changed except clearing request text." };
  }
  await admin.from("data_requests").update({
    status: "completed", admin_note: "Account and data deleted.", resolved_by: user.id, resolved_at: new Date().toISOString(),
  }).eq("id", requestId);
  await logAudit({ actorId: user.id, action: "privacy.account_deleted", entityType: "user", entityId: targetId, meta: { request_id: requestId } });
  revalidatePath("/admin/privacy");
  revalidatePath("/admin/users");
  return { message: "Account deleted." };
}

export async function runCleanupAction(): Promise<Result> {
  const { supabase, user } = await requireAdmin();
  const { data, error } = await supabase.rpc("purge_operational_data", {
    p_error_days: RETENTION.resolvedErrorLogDays, p_webhook_days: RETENTION.webhookEventDays,
  });
  if (error) {
    console.error("Cleanup failed:", error.message);
    return { error: "Cleanup failed. Make sure the Module 11 database migration has been run." };
  }
  const row = Array.isArray(data) ? data[0] : null;
  await logAudit({ actorId: user.id, action: "privacy.cleanup_run", entityType: "system", meta: row ?? {} });
  revalidatePath("/admin/privacy");
  return {
    message: row
      ? "Removed " + row.errors_deleted + " resolved error(s), " + row.webhooks_deleted + " old webhook record(s), " + row.limits_deleted + " rate-limit record(s)."
      : "Cleanup finished.",
  };
}
