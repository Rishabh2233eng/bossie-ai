import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "AI usage (admin)" };

type Row = { day: string; feature: string; calls: number | string; prompt_tokens: number | string; completion_tokens: number | string };
type Top = { user_id: string; email: string | null; calls: number | string };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const days = sp.days === "30" ? 30 : 7;
  const [usage, top] = await Promise.all([
    supabase.rpc("admin_usage_summary", { days }),
    supabase.rpc("admin_top_users", { days, lim: 10 }),
  ]);
  const rows = ((usage.data ?? []) as Row[]).map((r) => ({ ...r, calls: Number(r.calls), pt: Number(r.prompt_tokens), ct: Number(r.completion_tokens) }));

  const byFeature = new Map<string, { calls: number; pt: number; ct: number }>();
  const byDay = new Map<string, number>();
  for (const r of rows) {
    const f = byFeature.get(r.feature) ?? { calls: 0, pt: 0, ct: 0 };
    f.calls += r.calls; f.pt += r.pt; f.ct += r.ct;
    byFeature.set(r.feature, f);
    byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.calls);
  }
  const totalCalls = rows.reduce((n, r) => n + r.calls, 0);
  const totalTokens = rows.reduce((n, r) => n + r.pt + r.ct, 0);
  const fmt = (n: number) => n.toLocaleString("en-IN");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">AI usage</h1>
        <p className="text-sm text-muted-foreground">
          Daily limits per plan are set under <Link href="/admin/system-settings" className="text-accent hover:underline">System settings</Link>. Token counts appear only when the AI provider reports them. Cost is not calculated because the app does not know your provider pricing.
        </p>
      </div>
      <div className="flex gap-2 text-sm">
        {[7, 30].map((d) => (
          <Link key={d} href={"/admin/usage?days=" + d} className={cn("rounded-lg border px-3 py-1", days === d ? "border-primary bg-primary text-primary-foreground" : "border-border")}>Last {d} days</Link>
        ))}
      </div>
      {(usage.error || top.error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load usage. Make sure the Module 10 migration has been run.</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-background p-4"><p className="text-xs text-muted-foreground">AI calls</p><p className="text-2xl font-semibold text-primary">{fmt(totalCalls)}</p></div>
        <div className="rounded-2xl border border-border bg-background p-4"><p className="text-xs text-muted-foreground">Tokens reported</p><p className="text-2xl font-semibold text-primary">{fmt(totalTokens)}</p></div>
        <div className="rounded-2xl border border-border bg-background p-4"><p className="text-xs text-muted-foreground">Days with activity</p><p className="text-2xl font-semibold text-primary">{byDay.size}</p></div>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">By feature</h2>
        {byFeature.size === 0 ? <p className="text-sm text-muted-foreground">No AI usage in this period.</p> : (
          <div className="overflow-x-auto rounded-2xl border border-border bg-background">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="p-2">Feature</th><th>Calls</th><th>Prompt tokens</th><th>Completion tokens</th></tr></thead>
              <tbody>{[...byFeature.entries()].map(([f, v]) => (<tr key={f} className="border-t border-border"><td className="p-2">{f}</td><td>{fmt(v.calls)}</td><td>{fmt(v.pt)}</td><td>{fmt(v.ct)}</td></tr>))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">By day (India time)</h2>
        {byDay.size > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-border bg-background">
            <table className="w-full min-w-[280px] text-left text-sm">
              <thead className="text-xs text-muted-foreground"><tr><th className="p-2">Day</th><th>Calls</th></tr></thead>
              <tbody>{[...byDay.entries()].map(([d, c]) => (<tr key={d} className="border-t border-border"><td className="p-2">{d}</td><td>{fmt(c)}</td></tr>))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">Heaviest users</h2>
        {((top.data ?? []) as Top[]).length === 0 ? <p className="text-sm text-muted-foreground">No usage in this period.</p> : (
          <ul className="space-y-1 text-sm">
            {((top.data ?? []) as Top[]).map((t) => (<li key={t.user_id}>{t.email ?? t.user_id}: {fmt(Number(t.calls))} calls</li>))}
          </ul>
        )}
      </section>
    </div>
  );
}
