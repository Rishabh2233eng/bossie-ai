import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { FundingFilters, type FilterValues } from "@/components/funding/filters";
import { FundingCard } from "@/components/funding/funding-card";
import { EMPTY_INPUTS, project, type Inputs } from "@/lib/finance/calculations";
import { todayIST } from "@/lib/dates";
import { formatINR } from "@/lib/utils";
import { FUNDING_TYPE_VALUES, toSource, filterSources, evaluateMatch, sortEvaluated } from "@/lib/funding/matching";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Funding" };

const pick = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, profile, user } = await requireUser();
  { const g = await gateFeature(supabase, user.id, "funding"); if (g) return g; }
  const r = await resolveIdea(supabase, pick(sp.idea) || null, "/dashboard/funding", "Funding");
  if (!r.idea) return r.node;
  const idea = r.idea;
  const today = todayIST();

  const [srcRes, savedRes, modelRes, adminRes] = await Promise.all([
    supabase.from("funding_sources").select("*").eq("status", "verified").order("organization").limit(500),
    supabase.from("funding_matches").select("funding_source_id").eq("idea_id", idea.id),
    supabase.from("financial_models").select("inputs").eq("idea_id", idea.id).maybeSingle(),
    supabase.rpc("is_admin"),
  ]);
  const all = (srcRes.data ?? []).map((x) => toSource(x));
  const savedIds = new Set((savedRes.data ?? []).map((x) => x.funding_source_id as string));
  const isAdmin = adminRes.data === true;

  let suggested: number | null = null;
  if (modelRes.data) {
    const gap = project({ ...EMPTY_INPUTS, ...(modelRes.data.inputs as Partial<Inputs>) } as Inputs, "realistic").summary.fundingGap;
    suggested = gap > 0 ? Math.ceil(gap) : null;
  }
  const capitalRaw = sp.capital === undefined ? (suggested ? String(suggested) : "") : pick(sp.capital);
  const capitalNum = Number(capitalRaw);
  const capital = capitalRaw !== "" && Number.isFinite(capitalNum) && capitalNum > 0 ? capitalNum : null;

  const type = FUNDING_TYPE_VALUES.includes(pick(sp.type) as never) ? pick(sp.type) : "";
  const v: FilterValues = {
    idea: idea.id, type, state: pick(sp.state), industry: pick(sp.industry), stage: pick(sp.stage), capital: capitalRaw,
    matches: pick(sp.matches) === "1", closed: pick(sp.closed) === "1", saved: pick(sp.saved) === "1",
  };

  const filtered = filterSources(all, { type, state: v.state, industry: v.industry, stage: v.stage, capital, showClosed: v.closed }, today);
  const profileForMatch = { state: profile?.state ?? null, industry: profile?.industry ?? null, stage: profile?.business_stage ?? null, capitalNeeded: capital };
  let items = filtered.map((s) => ({ s, m: evaluateMatch(s, profileForMatch, today) }));
  if (v.matches) items = items.filter((x) => x.m.verdict === "match" || x.m.verdict === "possible");
  if (v.saved) items = items.filter((x) => savedIds.has(x.s.id));
  items = sortEvaluated(items);

  const missing = [!profile?.state && "state", !profile?.industry && "industry", !profile?.business_stage && "business stage"].filter(Boolean) as string[];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{idea.title}: funding</h1>
        <p className="text-sm text-muted-foreground">Funding listings for Indian founders, each checked by an admin against an official source.</p>
      </div>

      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
        A match only compares your profile with the criteria published in a listing. It does not mean you will receive funding, and no investor or organization has been contacted for you.
        Always confirm eligibility, amounts and deadlines on the official website before you apply.
      </p>

      {srcRes.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load listings. Make sure the Module 8 database migration has been run.</p>}

      {all.length === 0 && !srcRes.error ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          <p>No verified funding listings have been added yet.</p>
          <p>This platform only shows listings that an administrator has checked against an official source, and it never makes them up. In the meantime, check official sources such as the Startup India portal directly.</p>
          {isAdmin && <p><Link href="/admin/funding-sources" className="text-accent hover:underline">Add the first listing in the admin area</Link></p>}
        </div>
      ) : (
        <>
          <FundingFilters v={v} />
          <p className="text-xs text-muted-foreground">
            Matching uses your profile ({profile?.state ?? "state not set"}, {profile?.industry ?? "industry not set"}, {profile?.business_stage ?? "stage not set"})
            {capital ? " and a capital need of " + formatINR(capital) : ""}. Update your profile in <Link href="/dashboard/settings" className="text-accent hover:underline">Settings</Link>.
            {missing.length > 0 && " Missing: " + missing.join(", ") + ". Listings that depend on these show as possible fits until you set them."}
            {suggested !== null && sp.capital === undefined && " The capital need was filled from the funding gap in your financial model."}
          </p>
          <p className="text-sm">Showing {items.length} of {all.length} verified listings.</p>
          {items.length === 0 && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No listings match these filters. Try resetting them.</p>}
          <div className="space-y-4">
            {items.map((x) => (<FundingCard key={x.s.id} s={x.s} m={x.m} saved={savedIds.has(x.s.id)} ideaId={idea.id} />))}
          </div>
          <details className="rounded-2xl border border-border bg-background p-4 text-sm">
            <summary className="cursor-pointer font-medium text-primary">How matching works</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Your stage, industry and state come from your profile and are compared with the restrictions recorded in each listing. A listing with no restriction in a category counts as open.</li>
              <li>The capital amount is only used to rule a listing out when the official range is published and your need is outside it.</li>
              <li>If something is missing from your profile, the result is a possible fit, not a match.</li>
              <li>The eligibility text is shown in full because it contains conditions this tool cannot check for you.</li>
            </ul>
          </details>
        </>
      )}
    </div>
  );
}
