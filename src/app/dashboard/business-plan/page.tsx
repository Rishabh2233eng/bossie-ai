import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { aiConfigured } from "@/lib/ai/provider";
import { answeredCount, MIN_FOR_REPORT, type Answers } from "@/lib/ai/interview";
import type { PlanContent } from "@/lib/toolkit/toolkit";
import { ToolkitGenerator } from "@/components/toolkit/generator";
import { PlanView } from "@/components/toolkit/views";
import { DownloadLink } from "@/components/toolkit/download-link";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Business plan" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  { const g = await gateFeature(supabase, user.id, "business_plan"); if (g) return g; }
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/business-plan", "Business plan");
  if (!r.idea) return r.node;

  const { data: iv } = await supabase.from("interviews").select("answers").eq("idea_id", r.idea.id).maybeSingle();
  const topics = answeredCount((iv?.answers ?? {}) as Answers);

  const { data: latest, error } = await supabase
    .from("business_plans").select("id,version,content,created_at")
    .eq("idea_id", r.idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const plan = latest?.content as PlanContent | undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{r.idea.title}: business plan</h1>
        {latest && <p className="text-sm text-muted-foreground">Version {latest.version}, generated {new Date(latest.created_at).toLocaleString("en-IN")}.</p>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load plans. Make sure the Module 7 database migration has been run.</p>}
      <ToolkitGenerator ideaId={r.idea.id} kind="plan" ready={topics >= MIN_FOR_REPORT} aiReady={aiConfigured()} hasResult={Boolean(plan)}
        notReady={"Cover " + (MIN_FOR_REPORT - topics) + " more interview topic(s) first."} />
      {latest && <DownloadLink href={"/api/documents/pdf?type=plan&id=" + latest.id}>Download PDF</DownloadLink>}
      {plan && <PlanView plan={plan} />}
    </div>
  );
}
