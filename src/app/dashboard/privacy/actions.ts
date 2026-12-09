"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { cleanRequest } from "@/lib/validation/privacy";
import { checkAll } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

type Result = { error?: string; message?: string };

export async function submitRequestAction(type: string, details: string): Promise<Result> {
  const parsed = cleanRequest({ type, details });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, user } = await requireUser();

  const blocked = await checkAll([["request:" + user.id, 5, 86400]]);
  if (blocked) return { error: blocked };

  const { error } = await supabase
    .from("data_requests").insert({ user_id: user.id, type: parsed.data.type, details: parsed.data.details });
  if (error) {
    if (error.code === "23505") return { error: "You already have an open deletion request." };
    console.error("Request insert failed:", error.message);
    return { error: "Could not submit your request. Make sure the Module 11 database migration has been run." };
  }
  await logAudit({ actorId: user.id, action: "privacy.request_submitted", entityType: "data_request", meta: { type: parsed.data.type } });
  revalidatePath("/dashboard/privacy");
  return { message: "Your request was submitted. An administrator will review it." };
}

export async function cancelRequestAction(id: string): Promise<Result> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Request not found." };
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.rpc("cancel_data_request", { p_id: id });
  if (error || data !== true) return { error: "Only open requests can be cancelled." };
  await logAudit({ actorId: user.id, action: "privacy.request_cancelled", entityType: "data_request", entityId: id });
  revalidatePath("/dashboard/privacy");
  return { message: "Request cancelled." };
}
