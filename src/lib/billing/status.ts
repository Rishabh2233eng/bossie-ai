export type SubRow = {
  plan_code: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
} | null;

export const GRACE_MS = 3 * 86400000;

// Decides which plan's features a user may use right now. Fails closed to "free".
export function effectivePlanCode(sub: SubRow, now: Date = new Date()): string {
  if (!sub) return "free";
  const end = sub.current_period_end ? new Date(sub.current_period_end).getTime() : null;
  const t = now.getTime();
  if (sub.status === "active") {
    if (end !== null && t > end + GRACE_MS) return "free";
    return sub.plan_code;
  }
  if (["pending", "cancelled", "halted", "paused"].includes(sub.status) && end !== null && t <= end) return sub.plan_code;
  return "free";
}
