export type RzpSubscription = {
  id: string;
  plan_id?: string;
  status?: string;
  current_end?: number | null;
  has_scheduled_changes?: boolean;
};
export type RzpPayment = {
  id: string;
  amount: number;
  currency?: string;
  status?: string;
  method?: string;
  created_at?: number;
};

const STATUSES = ["created", "authenticated", "active", "pending", "halted", "cancelled", "completed", "expired", "paused"];

export function subscriptionPatch(e: RzpSubscription, existingCancel: boolean): Record<string, unknown> | null {
  if (!e.status || !STATUSES.includes(e.status)) return null;
  const patch: Record<string, unknown> = {
    status: e.status,
    cancel_at_period_end: existingCancel || e.has_scheduled_changes === true || e.status === "cancelled",
  };
  if (e.plan_id) patch.razorpay_plan_id = e.plan_id;
  if (typeof e.current_end === "number") patch.current_period_end = new Date(e.current_end * 1000).toISOString();
  return patch;
}

export function paymentRow(userId: string, subscriptionId: string | null, p: RzpPayment) {
  return {
    user_id: userId,
    razorpay_payment_id: p.id,
    razorpay_subscription_id: subscriptionId,
    amount_paise: Math.max(0, Math.round(Number(p.amount) || 0)),
    currency: p.currency ?? "INR",
    status: p.status ?? "unknown",
    method: p.method ?? null,
    paid_at: typeof p.created_at === "number" ? new Date(p.created_at * 1000).toISOString() : new Date().toISOString(),
  };
}
