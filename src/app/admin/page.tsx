import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Admin overview" };

export default async function Page() {
  const { supabase } = await requireAdmin();
  const t0 = performance.now();
  const probe = await supabase.from("plans").select("code", { count: "exact", head: true });
  const ms = Math.round(performance.now() - t0);

  const day = new Date(Date.now() - 86400000).toISOString();
  const week = new Date(Date.now() - 7 * 86400000).toISOString();
  const head = (t: string) => supabase.from(t).select("*", { count: "exact", head: true });
  const [users, newUsers, ideas, activeSubs, verified, drafts, ai24, errors] = await Promise.all([
    head("profiles"), head("profiles").gte("created_at", week), supabase.rpc("admin_idea_count").then((r) => ({ count: r.error ? null : Number(r.data ?? 0), error: r.error })),
    head("subscriptions").eq("status", "active"), head("funding_sources").eq("status", "verified"),
    head("funding_sources").eq("status", "draft"), head("ai_usage_logs").gte("created_at", day),
    head("error_logs").eq("resolved", false),
  ]);
  const v = (r: { count: number | null; error: unknown }) => (r.error ? "n/a" : String(r.count ?? 0));
  const cards: { label: string; value: string; href: string; note?: string }[] = [
    { label: "Registered users", value: v(users), href: "/admin/users", note: v(newUsers) + " in the last 7 days" },
    { label: "Business ideas", value: v(ideas), href: "/admin/users" },
    { label: "Active subscriptions", value: v(activeSubs), href: "/admin/subscriptions" },
    { label: "AI calls, last 24 hours", value: v(ai24), href: "/admin/usage" },
    { label: "Verified funding listings", value: v(verified), href: "/admin/funding-sources", note: v(drafts) + " drafts" },
    { label: "Open errors", value: v(errors), href: "/admin/errors" },
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-primary">Admin overview</h1>
      {(users.error || errors.error) && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Some figures show n/a. Make sure the migrations for Modules 7 to 10 have been run.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-2xl border border-border bg-background p-4 hover:bg-muted">
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold text-primary">{c.value}</p>
            {c.note && <p className="text-[11px] text-muted-foreground">{c.note}</p>}
          </Link>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        Database response: {probe.error ? "failed" : ms + " ms"} for one simple query from the server. This is a rough check only and is not performance monitoring.
      </p>
    </div>
  );
}
