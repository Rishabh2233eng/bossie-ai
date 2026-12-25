import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { resolveIdea } from "@/lib/ideas/resolve";
import { ComplianceToggle } from "@/components/compliance/toggle";
import { verificationAge, safeHttpUrl } from "@/lib/funding/matching";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Compliance checklist" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase } = await requireUser();
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/compliance", "Compliance checklist");
  if (!r.idea) return r.node;
  const [itRes, prRes] = await Promise.all([
    supabase.from("compliance_items").select("id,title,description,authority,applies_to,source_url,last_verified_at").eq("status", "verified").order("sort_order").limit(100),
    supabase.from("compliance_progress").select("item_id").eq("idea_id", r.idea.id),
  ]);
  const items = itRes.data ?? [];
  const done = new Set((prRes.data ?? []).map((x) => x.item_id as string));
  const count = items.filter((i) => done.has(i.id as string)).length;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{r.idea.title}: compliance checklist</h1>
        <p className="text-sm text-muted-foreground">Common registrations and steps for new businesses in India, each with its official source.</p>
      </div>
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">This is a starting list kept by administrators from official sources. Whether an item applies to you depends on your business, state and structure. Confirm on the official page or with a professional. It is not legal advice.</p>
      {(itRes.error || prRes.error) && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Could not load the checklist. Make sure the latest database migration has been run.</p>}
      {items.length === 0 && !itRes.error ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No verified items yet. An administrator adds them from official sources. Until then, check the Startup India portal and the relevant department websites.</p>
      ) : (
        <>
          <p className="text-sm font-medium text-primary">{count} of {items.length} done</p>
          <ul className="space-y-3">
            {items.map((i) => {
              const src = safeHttpUrl(i.source_url as string | null);
              const age = verificationAge(i.last_verified_at as string | null);
              return (
                <li key={i.id as string} className="space-y-2 rounded-2xl border border-border bg-background p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="font-semibold text-primary">{i.title}</h2>
                    <ComplianceToggle ideaId={r.idea!.id} itemId={i.id as string} done={done.has(i.id as string)} />
                  </div>
                  {i.applies_to && <p className="text-xs text-muted-foreground">May apply to: {i.applies_to}</p>}
                  <p className="whitespace-pre-wrap text-sm">{i.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.authority ? i.authority + " · " : ""}{src && <a className="text-accent hover:underline" href={src} target="_blank" rel="noopener noreferrer">Official source</a>}
                    {" · "}Last verified {i.last_verified_at ? new Date(i.last_verified_at as string).toLocaleDateString("en-IN") : "unknown"}
                    {age.stale && <span className="ml-1 font-medium text-amber-800">This check is old. Re-confirm on the official site.</span>}
                  </p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
