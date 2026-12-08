"use server";

import { logErr } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import {
  razorpayConfigured, createPlan, createSubscription, fetchSubscription, fetchPayment, cancelSubscription, RazorpayError,
} from "@/lib/payments/razorpay";
import { verifyCheckoutSignature } from "@/lib/payments/verify";
import { subscriptionPatch, paymentRow } from "@/lib/billing/sync";

export type CheckoutInit = {
  error?: string;
  subscriptionId?: string;
  keyId?: string;
  planName?: string;
  email?: string;
  name?: string;
};
type Result = { error?: string; message?: string };

const NOT_READY = "Payments are not set up yet. Add the Razorpay test keys and the Supabase service key to .env.local, then restart the server.";
const ready = () => razorpayConfigured() && adminConfigured();
const idPattern = /^[A-Za-z0-9_]{3,64}$/;

function friendly(e: unknown): string {
  if (e instanceof RazorpayError) return e.message.slice(0, 200);
  return "Something went wrong. Please try again.";
}
function refresh() {
  revalidatePath("/dashboard", "layout");
}

export async function startCheckoutAction(planCode: string): Promise<CheckoutInit> {
  if (!ready()) return { error: NOT_READY };
  const code = z.string().regex(/^[a-z_]{1,30}$/).safeParse(planCode);
  if (!code.success) return { error: "That plan is not available." };

  const { user, profile } = await requireUser();
  const admin = adminClient();
  const { data: plan } = await admin.from("plans").select("*").eq("code", code.data).eq("active", true).maybeSingle();
  if (!plan || Number(plan.price_inr) <= 0) return { error: "That plan is not available for purchase." };

  const { data: existing } = await admin.from("subscriptions").select("status").eq("user_id", user.id).maybeSingle();
  if (existing && ["active", "authenticated", "pending"].includes(existing.status as string)) {
    return { error: "You already have a subscription. Cancel it first, or use Refresh status if you just paid." };
  }

  const amount = Math.round(Number(plan.price_inr) * 100);
  try {
    let rzpPlanId = plan.razorpay_plan_id as string | null;
    if (!rzpPlanId || plan.razorpay_plan_amount_paise !== amount) {
      const created = await createPlan(plan.name + " (monthly)", amount);
      rzpPlanId = created.id;
      await admin.from("plans").update({ razorpay_plan_id: rzpPlanId, razorpay_plan_amount_paise: amount }).eq("code", plan.code);
    }
    const sub = await createSubscription(rzpPlanId, { user_id: user.id, plan_code: plan.code });
    const { error } = await admin.from("subscriptions").upsert(
      {
        user_id: user.id, plan_code: plan.code, status: "created", razorpay_subscription_id: sub.id,
        razorpay_plan_id: rzpPlanId, current_period_end: null, cancel_at_period_end: false,
      },
      { onConflict: "user_id" }
    );
    if (error) {
      await logErr("Subscription row failed:", error.message);
      return { error: "Could not start checkout. Please try again." };
    }
    return {
      subscriptionId: sub.id, keyId: process.env.RAZORPAY_KEY_ID, planName: plan.name as string,
      email: user.email ?? undefined, name: profile?.full_name ?? undefined,
    };
  } catch (e) {
    await logErr("Checkout start failed:", e);
    return { error: "Could not start checkout: " + friendly(e) };
  }
}

export async function verifyPaymentAction(i: { paymentId: string; subscriptionId: string; signature: string }): Promise<Result> {
  if (!ready()) return { error: NOT_READY };
  if (!idPattern.test(i.paymentId ?? "") || !idPattern.test(i.subscriptionId ?? "") || typeof i.signature !== "string" || i.signature.length > 200) {
    return { error: "The payment details were invalid." };
  }
  if (!verifyCheckoutSignature(i, process.env.RAZORPAY_KEY_SECRET)) {
    return { error: "The payment could not be verified, so your plan was not changed. If you were charged, contact support with your payment id." };
  }

  const { user } = await requireUser();
  const admin = adminClient();
  const { data: row } = await admin
    .from("subscriptions").select("user_id,cancel_at_period_end,razorpay_plan_id")
    .eq("user_id", user.id).eq("razorpay_subscription_id", i.subscriptionId).maybeSingle();
  if (!row) return { error: "That subscription does not belong to your account." };

  try {
    const sub = await fetchSubscription(i.subscriptionId);
    if (row.razorpay_plan_id && sub.plan_id && sub.plan_id !== row.razorpay_plan_id) return { error: "The subscription plan did not match." };
    const patch = subscriptionPatch(sub, row.cancel_at_period_end === true);
    if (patch) await admin.from("subscriptions").update(patch).eq("user_id", user.id);

    const pay = await fetchPayment(i.paymentId);
    if (pay.status === "captured" || pay.status === "authorized") {
      await admin.from("payments").upsert(paymentRow(user.id, i.subscriptionId, pay), { onConflict: "razorpay_payment_id" });
    }
    refresh();
    return sub.status === "active"
      ? { message: "Payment confirmed. Your plan is active." }
      : { message: "Payment received. Your plan switches on as soon as Razorpay confirms the first charge. Use Refresh status in a minute." };
  } catch (e) {
    await logErr("Payment verification failed:", e);
    return { error: "Your payment was signed correctly but we could not confirm it with Razorpay. Use Refresh status in a minute. " + friendly(e) };
  }
}

export async function syncSubscriptionAction(): Promise<Result> {
  if (!ready()) return { error: NOT_READY };
  const { user } = await requireUser();
  const admin = adminClient();
  const { data: row } = await admin
    .from("subscriptions").select("razorpay_subscription_id,cancel_at_period_end").eq("user_id", user.id).maybeSingle();
  if (!row?.razorpay_subscription_id) return { error: "You have no subscription to refresh." };
  try {
    const sub = await fetchSubscription(row.razorpay_subscription_id as string);
    const patch = subscriptionPatch(sub, row.cancel_at_period_end === true);
    if (patch) await admin.from("subscriptions").update(patch).eq("user_id", user.id);
    refresh();
    return { message: "Status refreshed from Razorpay: " + (sub.status ?? "unknown") + "." };
  } catch (e) {
    await logErr("Sync failed:", e);
    return { error: "Could not refresh: " + friendly(e) };
  }
}

export async function cancelSubscriptionAction(): Promise<Result> {
  if (!ready()) return { error: NOT_READY };
  const { user } = await requireUser();
  const admin = adminClient();
  const { data: row } = await admin
    .from("subscriptions").select("razorpay_subscription_id,status").eq("user_id", user.id).maybeSingle();
  if (!row?.razorpay_subscription_id || !["active", "authenticated", "pending"].includes(row.status as string)) {
    return { error: "There is no active subscription to cancel." };
  }
  try {
    const sub = await cancelSubscription(row.razorpay_subscription_id as string);
    const patch = subscriptionPatch(sub, true) ?? { cancel_at_period_end: true };
    await admin.from("subscriptions").update({ ...patch, cancel_at_period_end: true }).eq("user_id", user.id);
    refresh();
    return { message: "Your subscription will not renew. You keep your plan until the end of the period you have paid for." };
  } catch (e) {
    await logErr("Cancel failed:", e);
    return { error: "Could not cancel: " + friendly(e) };
  }
}
