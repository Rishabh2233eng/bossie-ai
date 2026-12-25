import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { ItemForm, SeedButton, RowActions, type ComplianceRow } from "@/components/admin/compliance-ui";
import { verificationAge } from "@/lib/funding/matching";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Compliance checklist (admin)" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("compliance_items").select("*").order("sort_order").limit(200);
  const items = (data ?? []) as ComplianceRow[];
  const editing = items.find((x) => x.id === sp.edit) ?? null;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Compliance checklist</h1>
        <p className="text-sm text-muted-foreground">Users see only verified items, each with its official source. {items.filter((i) => i.status === "verified").length} verified, {items.filter((i) => i.status === "draft").length} draft.</p>
      </div>
      {sp.saved && <p role="status" className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{sp.saved === "verified" ? "Saved and verified. Users can see it now." : "Saved as a draft. Users cannot see it."}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Could not load items. Make sure the latest database migration has been run.</p>}
      <SeedButton />
      <ItemForm key={editing?.id ?? "new"} item={editing} />
      <ul className="space-y-2">
        {items.map((x) => {
          const age = verificationAge(x.last_verified_at);
          return (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-primary">{x.title}</p>
                <p className="text-xs text-muted-foreground">{x.status}{x.status === "verified" && age.stale ? " · needs re-verification" : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={"/admin/compliance?edit=" + x.id} className="rounded-lg border border-border px-3 py-1 text-sm hover:bg-muted">Edit / verify</Link>
                <RowActions id={x.id} status={x.status} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
