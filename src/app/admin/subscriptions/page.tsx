import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { formatINR, cn } from "@/lib/utils";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Subscriptions (admin)" };
const STATUSES = ["created", "authenticated", "active", "pending", "halted", "cancelled", "completed", "expired", "paused"];

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status) ? sp.status : "";

  let sq = supabase.from("subscriptions")
    .select("user_id,plan_code,status,current_period_end,cancel_at_period_end,razorpay_subscription_id,updated_at")
    .order("updated_at", { ascending: false }).limit(500);
  if (status) sq = sq.eq("status", status);
  const [subsRes, payRes] = await Promise.all([
    sq,
    supabase.from("payments").select("id,user_id,razorpay_payment_id,amount_paise,status,method,paid_at").order("paid_at", { ascending: false }).limit(100),
  ]);
  const subs = subsRes.data ?? [];
  const pays = payRes.data ?? [];

  const ids = [...new Set([...subs.map((s) => s.user_id as string), ...pays.map((p) => p.user_id as string)])];
  const { data: profs } = ids.length ? await supabase.from("profiles").select("id,email,full_name").in("id", ids) : { data: [] };
  const who = new Map((profs ?? []).map((p) => [p.id as string, (p.email as string) ?? (p.full_name as string) ?? "unknown"]));

  const counts = new Map<string, number>();
  for (const s of subs) counts.set(s.status as string, (counts.get(s.status as string) ?? 0) + 1);
  const captured = pays.filter((p) => p.status === "captured").reduce((n, p) => n + Number(p.amount_paise), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-primary">Subscriptions and payments</h1>
      {(subsRes.error || payRes.error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load billing data. Make sure the Module 9 migration has been run.</p>}

      <section className="space-y-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/admin/subscriptions" className={cn("rounded-lg border px-3 py-1", !status ? "border-primary bg-primary text-primary-foreground" : "border-border")}>All</Link>
          {STATUSES.map((s) => (
            <Link key={s} href={"/admin/subscriptions?status=" + s} className={cn("rounded-lg border px-3 py-1", status === s ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
              {s}{!status && counts.get(s) ? " (" + counts.get(s) + ")" : ""}
            </Link>
          ))}
        </div>
        {subs.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No subscriptions found.</p> : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-background">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="p-2">User</th><th>Plan</th><th>Status</th><th>Period ends</th><th>Razorpay id</th></tr></thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.user_id as string} className="border-t border-border">
                    <td className="p-2">{who.get(s.user_id as string) ?? "unknown"}</td>
                    <td>{s.plan_code}</td>
                    <td>{s.status}{s.cancel_at_period_end ? " (ending)" : ""}</td>
                    <td>{s.current_period_end ? new Date(s.current_period_end as string).toLocaleDateString("en-IN") : "-"}</td>
                    <td className="font-mono text-xs">{s.razorpay_subscription_id ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted-foreground">Shows the latest 500 subscriptions. A row with no Razorpay id was created by hand, not by a real checkout.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-primary">Recent payments</h2>
        <p className="text-sm text-muted-foreground">Captured total in the {pays.length} payment(s) shown: {formatINR(captured / 100)}. This is not an all-time figure.</p>
        {pays.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No payments yet.</p> : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-background">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="p-2">Date</th><th>User</th><th>Amount</th><th>Status</th><th>Method</th><th>Payment id</th></tr></thead>
              <tbody>
                {pays.map((p) => (
                  <tr key={p.id as string} className="border-t border-border">
                    <td className="p-2">{p.paid_at ? new Date(p.paid_at as string).toLocaleDateString("en-IN") : "-"}</td>
                    <td>{who.get(p.user_id as string) ?? "unknown"}</td>
                    <td>{formatINR(Number(p.amount_paise) / 100)}</td>
                    <td>{p.status}</td>
                    <td className="uppercase">{p.method ?? "-"}</td>
                    <td className="font-mono text-xs">{p.razorpay_payment_id}</td>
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
