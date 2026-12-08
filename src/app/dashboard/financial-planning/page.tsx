import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { Planner } from "@/components/financial/planner";
import { Button } from "@/components/ui/button";
import { EMPTY_INPUTS, type Inputs } from "@/lib/finance/calculations";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Financial planning" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const ideaId = typeof sp.idea === "string" ? sp.idea : null;
  const { supabase, profile, user } = await requireUser();
  { const g = await gateFeature(supabase, user.id, "financial_planning"); if (g) return g; }

  if (!ideaId) {
    const { data } = await supabase
      .from("business_ideas").select("id,title").neq("status", "archived").order("created_at", { ascending: false });
    if (!data || data.length === 0) {
      return (
        <div className="space-y-3">
          <h1 className="text-2xl font-bold text-primary">Financial planning</h1>
          <p className="text-sm text-muted-foreground">Add a business idea first.</p>
          <Button asChild variant="accent"><Link href="/dashboard/ideas">Add an idea</Link></Button>
        </div>
      );
    }
    if (data.length === 1) redirect("/dashboard/financial-planning?idea=" + data[0].id);
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold text-primary">Choose an idea</h1>
        {data.map((i) => (
          <Link key={i.id} href={"/dashboard/financial-planning?idea=" + i.id}
            className="block rounded-xl border border-border bg-background p-4 hover:bg-muted">{i.title}</Link>
        ))}
      </div>
    );
  }

  const { data: idea } = await supabase.from("business_ideas").select("id,title").eq("id", ideaId).maybeSingle();
  if (!idea) notFound();

  const { data: model } = await supabase.from("financial_models").select("inputs").eq("idea_id", idea.id).maybeSingle();
  const saved = (model?.inputs ?? {}) as Partial<Inputs>;
  const budget = profile?.budget_inr != null ? Number(profile.budget_inr) : 0;
  const prefilled = !model && budget > 0;
  const initial: Inputs = { ...EMPTY_INPUTS, ...(prefilled ? { startingCapital: budget } : {}), ...saved };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{idea.title}: financial planning</h1>
        <p className="text-sm text-muted-foreground">Build a 12-month estimate in rupees with three scenarios.</p>
      </div>
      <Planner ideaId={idea.id} initial={initial} hasSaved={Boolean(model)} prefilled={prefilled} />
    </div>
  );
}
