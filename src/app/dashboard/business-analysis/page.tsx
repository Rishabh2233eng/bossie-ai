import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { aiConfigured } from "@/lib/ai/provider";
import { answeredCount, MIN_FOR_REPORT, type Answers } from "@/lib/ai/interview";
import type { Report } from "@/lib/ai/report";
import { GenerateButton } from "@/components/analysis/generate-button";
import { ReportView } from "@/components/analysis/report-view";
import { Button } from "@/components/ui/button";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Business analysis" };
export const maxDuration = 300;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const ideaId = typeof sp.idea === "string" ? sp.idea : null;
  const { supabase } = await requireUser();

  if (!ideaId) {
    const { data } = await supabase
      .from("business_ideas").select("id,title").neq("status", "archived").order("created_at", { ascending: false });
    if (!data || data.length === 0) {
      return (
        <div className="space-y-3">
          <h1 className="text-2xl font-bold text-primary">Business analysis</h1>
          <p className="text-sm text-muted-foreground">Add a business idea and complete the interview first.</p>
          <Button asChild variant="accent"><Link href="/dashboard/ideas">Add an idea</Link></Button>
        </div>
      );
    }
    if (data.length === 1) redirect("/dashboard/business-analysis?idea=" + data[0].id);
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold text-primary">Choose an idea</h1>
        {data.map((i) => (
          <Link key={i.id} href={"/dashboard/business-analysis?idea=" + i.id}
            className="block rounded-xl border border-border bg-background p-4 hover:bg-muted">{i.title}</Link>
        ))}
      </div>
    );
  }

  const { data: idea } = await supabase.from("business_ideas").select("id,title").eq("id", ideaId).maybeSingle();
  if (!idea) notFound();

  const { data: iv } = await supabase.from("interviews").select("answers").eq("idea_id", idea.id).maybeSingle();
  const count = answeredCount((iv?.answers ?? {}) as Answers);

  const { data: latest } = await supabase
    .from("business_analyses").select("report,model,version,created_at")
    .eq("idea_id", idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{idea.title}: business analysis</h1>
        {latest && (
          <p className="text-sm text-muted-foreground">
            Version {latest.version}, generated {new Date(latest.created_at).toLocaleString("en-IN")}
            {latest.model ? " with " + latest.model : ""}.
          </p>
        )}
      </div>
      <GenerateButton
        ideaId={idea.id} ready={count >= MIN_FOR_REPORT} aiReady={aiConfigured()}
        hasReport={Boolean(latest)} needed={Math.max(0, MIN_FOR_REPORT - count)}
      />
      {latest && <ReportView report={latest.report as Report} />}
      {!latest && (
        <p className="text-sm text-muted-foreground">
          The report covers 18 sections including market, competitors, costs, SWOT and risks, with India-specific points. Every point is labelled by how reliable it is.
        </p>
      )}
    </div>
  );
}
