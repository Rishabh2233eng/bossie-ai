import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { PlanForm, type PlanRow } from "@/components/admin/plan-form";
import { envStatus } from "@/lib/admin/helpers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "System settings (admin)" };

export default async function Page() {
  const { supabase } = await requireAdmin();
  const checks = envStatus(process.env);
  const { data, error } = await supabase
    .from("plans").select("code,name,tagline,price_inr,active,max_ideas,ai_messages_per_day,reports_per_day,feature_list").order("sort_order");
  const plans: PlanRow[] = (data ?? []).map((p) => ({
    code: String(p.code), name: String(p.name), tagline: String(p.tagline ?? ""), price_inr: Number(p.price_inr), active: p.active === true,
    max_ideas: Number(p.max_ideas), ai_messages_per_day: Number(p.ai_messages_per_day), reports_per_day: Number(p.reports_per_day),
    feature_list: Array.isArray(p.feature_list) ? p.feature_list.map(String) : [],
  }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-primary">System settings</h1>

      <section className="space-y-2 rounded-2xl border border-border bg-background p-5">
        <h2 className="text-lg font-semibold text-primary">Environment checklist</h2>
        <p className="text-xs text-muted-foreground">Shows whether each setting exists on this server. Values are never displayed. Change them in your environment file or hosting settings, then restart.</p>
        <ul className="space-y-1 text-sm">
          {checks.map((c) => (
            <li key={c.label} className="flex gap-2">
              <span aria-hidden className={cn("w-4 font-semibold", c.ok ? "text-green-700" : "text-red-700")}>{c.ok ? "✓" : "✗"}</span>
              <span className="sr-only">{c.ok ? "Set:" : "Not set:"}</span>
              <span>{c.label}{c.note && <span className="text-muted-foreground"> ({c.note})</span>}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-primary">Plans, prices and AI limits</h2>
        <p className="text-sm text-muted-foreground">
          Changes apply to everyone immediately. A new price is used for new subscribers only. People already subscribed keep paying the amount they signed up at until they cancel and subscribe again.
        </p>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load plans. Make sure the Module 9 migration has been run.</p>}
        {plans.map((p) => (<PlanForm key={p.code + p.price_inr + p.max_ideas + p.ai_messages_per_day + p.reports_per_day} plan={p} />))}
      </section>
    </div>
  );
}
