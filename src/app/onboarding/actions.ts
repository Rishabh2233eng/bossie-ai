"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { recordConsents } from "@/lib/privacy/consent";
import { parseProfileForm } from "@/lib/validation/profile";
import type { ActionState } from "@/types";

export async function saveProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user, profile } = await requireUser();
  const parsed = parseProfileForm(fd);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const mode = fd.get("mode");
  const update: Record<string, unknown> = { ...parsed.data, country: "India" };

  if (!profile?.terms_accepted_at) {
    if (fd.get("consent") !== "on") return { error: "Please accept the Terms and Privacy Policy to continue." };
    const now = new Date().toISOString();
    update.terms_accepted_at = now;
    update.privacy_accepted_at = now;
  }
  if (mode === "onboarding") update.onboarding_completed = true;

  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) return { error: "Could not save your profile. Please try again." };
  if (update.terms_accepted_at) await recordConsents(supabase, user.id);

  if (mode === "onboarding") redirect("/dashboard");
  revalidatePath("/dashboard", "layout");
  return { success: "Profile saved." };
}

// Skipping is only offered once consent has been recorded.
export async function skipOnboardingAction() {
  const { supabase, user, profile } = await requireUser();
  if (!profile?.terms_accepted_at) redirect("/onboarding");
  await supabase.from("profiles").update({ onboarding_completed: true }).eq("id", user.id);
  redirect("/dashboard");
}
