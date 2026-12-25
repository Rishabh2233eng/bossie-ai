"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";

export async function setRemindersAction(on: boolean): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({ email_reminders: on === true }).eq("id", user.id);
  if (error) return { error: "Could not save. Make sure the latest database migration has been run." };
  revalidatePath("/dashboard/notifications");
  return {};
}
