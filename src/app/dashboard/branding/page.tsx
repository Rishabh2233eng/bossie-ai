import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { aiConfigured } from "@/lib/ai/provider";
import type { NamesContent, BrandingContent } from "@/lib/toolkit/toolkit";
import { ToolkitGenerator } from "@/components/toolkit/generator";
import { NamesView, BrandingView } from "@/components/toolkit/views";
import { WordmarkMaker } from "@/components/toolkit/wordmark";
import { DownloadLink } from "@/components/toolkit/download-link";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Branding" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  { const g = await gateFeature(supabase, user.id, "branding"); if (g) return g; }
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/branding", "Branding");
  if (!r.idea) return r.node;

  const latest = (type: string) =>
    supabase.from("brand_assets").select("id,version,content").eq("idea_id", r.idea!.id).eq("asset_type", type)
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const [namesRes, brandRes] = await Promise.all([latest("names"), latest("branding")]);
  const names = namesRes.data?.content as NamesContent | undefined;
  const brand = brandRes.data?.content as BrandingContent | undefined;
  const aiReady = aiConfigured();
  const suggestions = [r.idea.title, ...(names?.names.map((n) => n.name) ?? [])];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-primary">{r.idea.title}: branding</h1>
      {(namesRes.error || brandRes.error) && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load brand assets. Make sure the Module 7 database migration has been run.</p>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-primary">Business names</h2>
        <ToolkitGenerator ideaId={r.idea.id} kind="names" ready aiReady={aiReady} hasResult={Boolean(names)} />
        {namesRes.data && <DownloadLink href={"/api/documents/pdf?type=names&id=" + namesRes.data.id}>Download PDF</DownloadLink>}
        {names && <NamesView c={names} />}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-primary">Brand identity</h2>
        <ToolkitGenerator ideaId={r.idea.id} kind="branding" ready aiReady={aiReady} hasResult={Boolean(brand)} />
        {brandRes.data && <DownloadLink href={"/api/documents/pdf?type=branding&id=" + brandRes.data.id}>Download PDF</DownloadLink>}
        {brand && (
          <>
            <BrandingView c={brand} />
            <WordmarkMaker colors={brand.colors} suggestions={suggestions} />
          </>
        )}
      </section>
    </div>
  );
}
