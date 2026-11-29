// Only allow same-site relative paths (prevents open-redirect attacks)
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.includes(String.fromCharCode(92))) return fallback;
  return next;
}
