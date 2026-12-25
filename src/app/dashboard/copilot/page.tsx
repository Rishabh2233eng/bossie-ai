import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { aiConfigured } from "@/lib/ai/provider";
import { CopilotChat } from "@/components/copilot/chat";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Founder copilot" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  const gate = await gateFeature(supabase, user.id, "copilot");
  if (gate) return gate;
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/copilot", "Founder copilot");
  if (!r.idea) return r.node;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{r.idea.title}: founder copilot</h1>
        <p className="text-sm text-muted-foreground">A mentor that answers from your own idea, plan and numbers.</p>
      </div>
      <CopilotChat ideaId={r.idea.id} aiReady={aiConfigured()} />
    </div>
  );
}
