import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { formatErrArgs } from "@/lib/admin/helpers";

// Logs to the console and, when the service key is set, to the admin error log. It never throws.
export async function logErr(message: string, ...rest: unknown[]) {
  console.error(message, ...rest);
  if (!adminConfigured()) return;
  try {
    await adminClient().from("error_logs").insert(formatErrArgs(message, rest));
  } catch {
    /* logging must never break the request */
  }
}
