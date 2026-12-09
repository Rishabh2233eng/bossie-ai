import crypto from "node:crypto";
import { headers } from "next/headers";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { memoryLimit, getClientIp, waitText, type Entry } from "./rate-limit-core";

const store = new Map<string, Entry>();

export async function clientIp(): Promise<string> {
  const h = await headers();
  return getClientIp((n) => h.get(n));
}

// Keys can contain emails, so only a hash is stored.
export async function limit(rawKey: string, max: number, windowSec: number) {
  const key = crypto.createHash("sha256").update(rawKey).digest("hex");
  if (adminConfigured()) {
    try {
      const { data, error } = await adminClient().rpc("check_rate_limit", { p_key: key, p_max: max, p_window: windowSec });
      if (!error && Array.isArray(data) && data[0]) {
        return { ok: data[0].allowed === true, retryAfterSec: Number(data[0].retry_after) || windowSec };
      }
      if (error) console.error("Rate limit lookup failed:", error.message);
    } catch (e) {
      console.error("Rate limit lookup failed:", e instanceof Error ? e.message : e);
    }
  }
  return memoryLimit(store, key, max, windowSec * 1000, Date.now());
}

// Returns an error message if any rule is exceeded, otherwise null.
export async function checkAll(rules: [string, number, number][]): Promise<string | null> {
  for (const [k, max, win] of rules) {
    const r = await limit(k, max, win);
    if (!r.ok) return "Too many attempts. Please wait about " + waitText(r.retryAfterSec) + " and try again.";
  }
  return null;
}
