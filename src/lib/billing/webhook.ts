import type { SupabaseClient } from "@supabase/supabase-js";
import { subscriptionPatch, paymentRow, type RzpSubscription, type RzpPayment } from "./sync";

type Event = {
  event?: string;
  payload?: { subscription?: { entity?: RzpSubscription }; payment?: { entity?: RzpPayment } };
};

export async function processWebhook(admin: SupabaseClient, ev: Event): Promise<string> {
  const name = ev.event ?? "";
  const sub = ev.payload?.subscription?.entity;
  const pay = ev.payload?.payment?.entity;
  if (!name.startsWith("subscription.") || !sub?.id) return "ignored";

  const { data: row } = await admin
    .from("subscriptions").select("user_id,cancel_at_period_end").eq("razorpay_subscription_id", sub.id).maybeSingle();
  if (!row) return "unknown_subscription";

  const patch = subscriptionPatch(sub, row.cancel_at_period_end === true);
  if (patch) {
    const { error } = await admin.from("subscriptions").update(patch).eq("razorpay_subscription_id", sub.id);
    if (error) throw new Error("Could not update subscription: " + error.message);
  }
  if (name === "subscription.charged" && pay?.id) {
    const { error } = await admin
      .from("payments").upsert(paymentRow(row.user_id as string, sub.id, pay), { onConflict: "razorpay_payment_id" });
    if (error) throw new Error("Could not record payment: " + error.message);
  }
  return "processed";
}
