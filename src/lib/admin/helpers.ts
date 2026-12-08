// Keeps letters, digits and a few safe symbols so a search cannot break the database filter.
export function cleanSearch(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[^\p{L}\p{N}@.\-_+ ]/gu, "").trim().slice(0, 60);
}

export function pageRange(raw: unknown, size: number) {
  const n = typeof raw === "string" ? parseInt(raw, 10) : NaN;
  const page = Number.isFinite(n) && n >= 1 ? Math.min(n, 1000) : 1;
  return { page, from: (page - 1) * size, to: page * size - 1 };
}

const SECRET = /(rzp_(?:test|live)_\w+|sk-[\w-]+|gsk_\w+|sb_secret_\w+|sb_publishable_\w+|eyJ[\w-]+\.[\w-]+\.[\w-]+)/g;
export const scrub = (s: string) => s.replace(SECRET, "[redacted]");

// Only the message and Error text are kept. Other arguments (which could hold user content) are dropped.
export function formatErrArgs(message: string, rest: unknown[]) {
  const detail = rest.filter((x): x is Error => x instanceof Error).map((e) => e.message).join(" | ");
  return {
    message: scrub(String(message)).replace(/[:\s]+$/, "").slice(0, 200),
    detail: scrub(detail).slice(0, 500) || null,
  };
}

export type EnvCheck = { label: string; ok: boolean; note: string };

// Reports whether settings exist. It never returns secret values.
export function envStatus(env: Record<string, string | undefined>): EnvCheck[] {
  const has = (k: string) => Boolean(env[k] && env[k]!.trim());
  const rz = env.RAZORPAY_KEY_ID ?? "";
  const site = env.NEXT_PUBLIC_SITE_URL ?? "";
  return [
    { label: "Supabase URL and public key", ok: has("NEXT_PUBLIC_SUPABASE_URL") && has("NEXT_PUBLIC_SUPABASE_ANON_KEY"), note: "" },
    { label: "Supabase service key", ok: has("SUPABASE_SERVICE_ROLE_KEY"), note: "Needed for payments, suspensions and the error log." },
    { label: "AI provider", ok: has("LLM_BASE_URL") && has("LLM_API_KEY") && has("LLM_MODEL"), note: has("LLM_MODEL") ? "Model: " + env.LLM_MODEL : "Set LLM_BASE_URL, LLM_API_KEY and LLM_MODEL." },
    { label: "Razorpay keys", ok: has("RAZORPAY_KEY_ID") && has("RAZORPAY_KEY_SECRET"), note: rz.startsWith("rzp_test_") ? "Test mode" : rz.startsWith("rzp_live_") ? "LIVE mode" : "Not set" },
    { label: "Razorpay webhook secret", ok: has("RAZORPAY_WEBHOOK_SECRET"), note: "" },
    { label: "Support email", ok: has("NEXT_PUBLIC_SUPPORT_EMAIL"), note: "Shown on the contact page." },
    { label: "Public site URL", ok: has("NEXT_PUBLIC_SITE_URL") && !site.includes("localhost"), note: site.includes("localhost") ? "Still points to localhost." : "" },
  ];
}
