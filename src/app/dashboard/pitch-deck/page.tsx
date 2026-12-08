import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { aiConfigured } from "@/lib/ai/provider";
import { answeredCount, MIN_FOR_REPORT, type Answers } from "@/lib/ai/interview";
import type { DeckContent } from "@/lib/toolkit/toolkit";
import { ToolkitGenerator } from "@/components/toolkit/generator";
import { DeckEditor } from "@/components/toolkit/deck-editor";
import { DownloadLink } from "@/components/toolkit/download-link";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Pitch deck" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  { const g = await gateFeature(supabase, user.id, "pitch_deck"); if (g) return g; }
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/pitch-deck", "Pitch deck");
  if (!r.idea) return r.node;

  const { data: iv } = await supabase.from("interviews").select("answers").eq("idea_id", r.idea.id).maybeSingle();
  const topics = answeredCount((iv?.answers ?? {}) as Answers);

  const { data: latest, error } = await supabase
    .from("pitch_decks").select("id,version,content,created_at")
    .eq("idea_id", r.idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const deck = latest?.content as DeckContent | undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-primary">{r.idea.title}: pitch deck</h1>
        {latest && <p className="text-sm text-muted-foreground">Version {latest.version}, generated {new Date(latest.created_at).toLocaleString("en-IN")}.</p>}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load decks. Make sure the Module 7 database migration has been run.</p>}
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
        An AI-written first draft. Fill in the placeholders (such as founder names and the funding amount) and remove anything you cannot back up before showing it to anyone.
      </p>
      <ToolkitGenerator ideaId={r.idea.id} kind="deck" ready={topics >= MIN_FOR_REPORT} aiReady={aiConfigured()} hasResult={Boolean(deck)}
        notReady={"Cover " + (MIN_FOR_REPORT - topics) + " more interview topic(s) first."} />
      {latest && deck && (
        <>
          <div className="flex flex-wrap gap-2">
            <DownloadLink href={"/api/documents/pdf?type=deck&id=" + latest.id}>Download PDF</DownloadLink>
            <DownloadLink href={"/api/documents/pptx?id=" + latest.id}>Download PowerPoint</DownloadLink>
          </div>
          <DeckEditor key={latest.id} deckId={latest.id} initial={deck.slides} figures={deck.figures} />
        </>
      )}
    </div>
  );
}
