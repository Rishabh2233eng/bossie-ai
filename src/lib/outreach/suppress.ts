import crypto from "node:crypto";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";

export const hashEmail = (e: string) => crypto.createHash("sha256").update(e.trim().toLowerCase()).digest("hex");

// Returns true when the address must not be emailed. If the list cannot be checked, it blocks sending.
export async function isSuppressed(email: string): Promise<boolean> {
  if (!adminConfigured()) return true;
  const { data, error } = await adminClient().from("outreach_suppressions").select("email_hash").eq("email_hash", hashEmail(email)).maybeSingle();
  if (error) return true;
  return Boolean(data);
}

export async function suppress(email: string): Promise<boolean> {
  if (!adminConfigured()) return false;
  const { error } = await adminClient().from("outreach_suppressions").upsert({ email_hash: hashEmail(email) }, { onConflict: "email_hash" });
  return !error;
}
