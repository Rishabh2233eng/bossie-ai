import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { aiConfigured } from "@/lib/ai/provider";
import type { MarketingContent } from "@/lib/toolkit/toolkit";
import { ToolkitGenerator } from "@/components/toolkit/generator";
import { MarketingView } from "@/components/toolkit/views";
import { DownloadLink } from "@/components/toolkit/download-link";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Marketing toolkit" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  { const g = await gateFeature(supabase, user.id, "marketing"); if (g) return g; }
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/marketing", "Marketing toolkit");
  if (!r.idea) return r.node;

  const { data: latest, error } = await supabase
    .from("brand_assets").select("id,version,content,created_at").eq("idea_id", r.idea.id).eq("asset_type", "marketing")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const c = latest?.content as MarketingContent | undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{r.idea.title}: marketing toolkit</h1>
        {latest && <p className="text-sm text-muted-foreground">Version {latest.version}, generated {new Date(latest.created_at).toLocaleString("en-IN")}.</p>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load marketing content. Make sure the Module 7 database migration has been run.</p>}
      <ToolkitGenerator ideaId={r.idea.id} kind="marketing" ready aiReady={aiConfigured()} hasResult={Boolean(c)} />
      {latest && <DownloadLink href={"/api/documents/pdf?type=marketing&id=" + latest.id}>Download PDF</DownloadLink>}
      {c && <MarketingView c={c} />}
    </div>
  );
}
