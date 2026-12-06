import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { FundingForm } from "@/components/admin/funding-form";
import { RowActions } from "@/components/admin/funding-row-actions";
import { FUNDING_TYPE_LABELS, toSource, verificationAge } from "@/lib/funding/matching";
import { cn } from "@/lib/utils";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Funding sources (admin)" };

const STATUS_CLS = { verified: "bg-green-50 text-green-800", draft: "bg-amber-50 text-amber-900", archived: "bg-slate-100 text-slate-700" } as const;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("funding_sources").select("*").order("updated_at", { ascending: false }).limit(500);
  const list = (data ?? []).map((r) => toSource(r));
  const editId = typeof sp.edit === "string" ? sp.edit : null;
  const editing = list.find((x) => x.id === editId) ?? null;
  const saved = sp.saved === "verified" ? "Saved and marked verified. It is now visible to users." : sp.saved === "draft" ? "Saved as a draft. Users cannot see it yet." : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Funding sources</h1>
        <p className="text-sm text-muted-foreground">
          Users only see verified listings. Every verified listing needs an official source link and your confirmation. {list.filter((x) => x.status === "verified").length} verified, {list.filter((x) => x.status === "draft").length} draft.
        </p>
      </div>
      {saved && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{saved}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load listings. Make sure the Module 8 database migration has been run.</p>}

      <FundingForm key={editing?.id ?? "new"} source={editing} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">All listings</h2>
        {list.length === 0 && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No listings yet. Add the first one above.</p>}
        <ul className="space-y-2">
          {list.map((x) => {
            const age = verificationAge(x.last_verified_at);
            return (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{x.name} <span className="text-muted-foreground">· {x.organization}</span></p>
                  <p className="text-xs text-muted-foreground">
                    {FUNDING_TYPE_LABELS[x.funding_type]}
                    {x.status === "verified" && x.last_verified_at && " · verified " + new Date(x.last_verified_at).toLocaleDateString("en-IN")}
                    {x.status === "verified" && age.stale && <span className="ml-1 font-medium text-amber-800">Needs re-verification</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_CLS[x.status])}>{x.status}</span>
                  <Link href={"/admin/funding-sources?edit=" + x.id} className="rounded-lg border border-border px-3 py-1 text-sm hover:bg-muted">Edit / re-verify</Link>
                  <RowActions id={x.id} status={x.status} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
