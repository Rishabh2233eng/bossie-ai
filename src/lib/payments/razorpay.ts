import type { RzpSubscription, RzpPayment } from "@/lib/billing/sync";

export class RazorpayError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

async function call<T>(method: "GET" | "POST", p: string, body?: unknown): Promise<T> {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new RazorpayError("Razorpay is not configured.", 0);
  const res = await fetch("https://api.razorpay.com/v1" + p, {
    method,
    headers: {
      Authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    const desc = (json as { error?: { description?: string } } | null)?.error?.description;
    throw new RazorpayError(desc ?? "Razorpay error " + res.status, res.status);
  }
  return json as T;
}

export const createPlan = (name: string, amountPaise: number) =>
  call<{ id: string }>("POST", "/plans", {
    period: "monthly",
    interval: 1,
    item: { name, amount: amountPaise, currency: "INR", description: name },
  });

export const createSubscription = (planId: string, notes: Record<string, string>) =>
  call<RzpSubscription>("POST", "/subscriptions", { plan_id: planId, total_count: 120, customer_notify: 1, notes });

export const fetchSubscription = (id: string) => call<RzpSubscription>("GET", "/subscriptions/" + encodeURIComponent(id));
export const fetchPayment = (id: string) => call<RzpPayment>("GET", "/payments/" + encodeURIComponent(id));
export const cancelSubscription = (id: string) =>
  call<RzpSubscription>("POST", "/subscriptions/" + encodeURIComponent(id) + "/cancel", { cancel_at_cycle_end: 1 });
export const cancelSubscriptionNow = (id: string) =>
  call<RzpSubscription>("POST", "/subscriptions/" + encodeURIComponent(id) + "/cancel", { cancel_at_cycle_end: 0 });
