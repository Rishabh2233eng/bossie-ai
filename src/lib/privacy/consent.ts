import type { SupabaseClient } from "@supabase/supabase-js";
import { POLICY_VERSION } from "@/config/privacy";

export function consentRows(userId: string, version: string = POLICY_VERSION) {
  return (["terms", "privacy"] as const).map((purpose) => ({ user_id: userId, purpose, version }));
}

export async function recordConsents(supabase: SupabaseClient, userId: string) {
  const { error } = await supabase.from("consents").insert(consentRows(userId));
  if (error) console.error("Consent record failed:", error.message);
}
