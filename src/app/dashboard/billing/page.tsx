import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { getEntitlements } from "@/lib/billing/entitlements";
import { SubscribeButton } from "@/components/billing/subscribe-button";
import { ManageButtons } from "@/components/billing/manage-buttons";
import { razorpayConfigured } from "@/lib/payments/razorpay";
import { adminConfigured } from "@/lib/supabase/admin";
import { formatINR, cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Billing" };

const STATUS_TEXT: Record<string, string> = {
  created: "Checkout started, not paid",
  authenticated: "Payment authorised, activating",
  active: "Active",
  pending: "Payment pending, Razorpay is retrying",
  halted: "Stopped after failed payments",
  cancelled: "Cancelled",
  completed: "Completed",
  expired: "Expired",
  paused: "Paused",
};

export default async function Page() {
  const { supabase, user } = await requireUser();
  const [ent, plansRes, payRes] = await Promise.all([
    getEntitlements(supabase, user.id),
    supabase.from("plans").select("code,name,tagline,price_inr,max_ideas,ai_messages_per_day,reports_per_day,feature_list")
      .eq("active", true).order("sort_order"),
    supabase.from("payments").select("id,razorpay_payment_id,amount_paise,currency,status,method,paid_at")
      .eq("user_id", user.id)
      .order("paid_at", { ascending: false }).limit(50),
  ]);
  const plans = plansRes.data ?? [];
  const payments = payRes.data ?? [];
  const ready = razorpayConfigured() && adminConfigured();
  const testMode = process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") ?? false;
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI";
  const live = ent.status !== null && ["active", "authenticated", "pending"].includes(ent.status);
  const end = ent.periodEnd ? new Date(ent.periodEnd).toLocaleDateString("en-IN") : null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-primary">Billing</h1>

      {!ready && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Payments are not set up on this server yet, so subscribing is turned off. Add the Razorpay test keys and the Supabase service key to .env.local, then restart.
        </p>
      )}
      {ready && testMode && (
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Test mode: payments use Razorpay test credentials and no real money moves.</p>
      )}
      {(plansRes.error || payRes.error) && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load billing data. Make sure the Module 9 database migration has been run.</p>
      )}

      <section className="space-y-3 rounded-2xl border border-border bg-background p-5">
        <h2 className="text-lg font-semibold text-primary">Your plan: {ent.planName}</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-muted-foreground">Subscription status</dt><dd className="font-medium">{ent.status ? STATUS_TEXT[ent.status] ?? ent.status : "No subscription"}</dd></div>
          {end && <div><dt className="text-xs text-muted-foreground">{ent.cancelAtPeriodEnd ? "Access until" : "Current period ends"}</dt><dd className="font-medium">{end}</dd></div>}
          <div><dt className="text-xs text-muted-foreground">Your limits</dt><dd className="font-medium">{ent.maxIdeas} idea(s), {ent.aiPerDay} AI messages and {ent.reportsPerDay} report(s) per day</dd></div>
        </dl>
        {ent.cancelAtPeriodEnd && <p className="text-sm text-muted-foreground">Your subscription is set to end and will not renew.</p>}
        {ent.status && <ManageButtons canCancel={live && !ent.cancelAtPeriodEnd} />}
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const price = Number(p.price_inr);
          const current = ent.planCode === p.code;
          return (
            <div key={p.code} className={cn("flex flex-col rounded-2xl border bg-background p-5", current ? "border-accent ring-2 ring-accent" : "border-border")}>
              <h3 className="text-lg font-semibold text-primary">{p.name}</h3>
              <p className="text-sm text-muted-foreground">{p.tagline}</p>
              <p className="mt-3 text-3xl font-bold text-primary">{formatINR(price)}<span className="text-sm font-normal text-muted-foreground">{price > 0 ? " /month" : ""}</span></p>
              <ul className="mt-4 flex-1 list-disc space-y-1 pl-5 text-sm">
                {((p.feature_list as string[]) ?? []).map((f) => (<li key={f}>{f}</li>))}
              </ul>
              <div className="mt-4">
                {current ? (
                  <p className="text-center text-sm font-medium text-accent">Your current plan</p>
                ) : price === 0 ? (
                  <p className="text-center text-xs text-muted-foreground">You return to Free when a paid plan ends.</p>
                ) : live ? (
                  <p className="text-center text-xs text-muted-foreground">Cancel your current plan first to switch.</p>
                ) : (
                  <SubscribeButton planCode={p.code as string} label={"Subscribe to " + p.name} brand={brand} disabled={!ready} />
                )}
              </div>
            </div>
          );
        })}
      </section>
      <p className="text-xs text-muted-foreground">Prices are in Indian rupees and billed monthly through Razorpay. Taxes are not itemised here and GST invoices are not generated by this app yet.</p>

      <section className="space-y-2 rounded-2xl border border-border bg-background p-5">
        <h2 className="text-lg font-semibold text-primary">Payment history</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="py-1">Date</th><th>Amount</th><th>Status</th><th>Method</th><th>Payment id</th></tr></thead>
              <tbody>
                {payments.map((x) => (
                  <tr key={x.id} className="border-t border-border">
                    <td className="py-1">{x.paid_at ? new Date(x.paid_at).toLocaleDateString("en-IN") : "-"}</td>
                    <td>{formatINR(Number(x.amount_paise) / 100)}</td>
                    <td className="capitalize">{x.status}</td>
                    <td className="uppercase">{x.method ?? "-"}</td>
                    <td className="font-mono text-xs">{x.razorpay_payment_id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
