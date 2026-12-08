import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { ResolveButton, ClearResolvedButton } from "@/components/admin/error-actions";
import { adminConfigured } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Errors (admin)" };

export default async function Page() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase
    .from("error_logs").select("id,message,detail,resolved,created_at")
    .order("resolved", { ascending: true }).order("created_at", { ascending: false }).limit(100);
  const rows = data ?? [];
  const open = rows.filter((r) => !r.resolved).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">Platform errors</h1>
        <p className="text-sm text-muted-foreground">
          Failures from AI calls, payments, webhooks and exports are recorded here with secrets removed. {open} open. This is a basic log. A hosted monitoring tool should be added before launch.
        </p>
      </div>
      {!adminConfigured() && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The Supabase service key is not set, so new errors cannot be recorded.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load errors. Make sure the Module 10 migration has been run.</p>}
      <ClearResolvedButton />
      {rows.length === 0 && !error && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No errors recorded.</p>}
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id as string} className={cn("flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-background p-3", r.resolved ? "border-border opacity-60" : "border-red-200")}>
            <div className="min-w-0">
              <p className="text-sm font-medium">{r.message}</p>
              {r.detail && <p className="break-words text-xs text-muted-foreground">{r.detail}</p>}
              <p className="text-xs text-muted-foreground">{new Date(r.created_at as string).toLocaleString("en-IN")}</p>
            </div>
            {!r.resolved && <ResolveButton id={r.id as string} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
