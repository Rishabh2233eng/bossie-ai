"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/guards";
import { getProvider, AiNotConfiguredError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { answeredCount, MIN_FOR_REPORT, type Answers } from "@/lib/ai/interview";
import {
  BATCHES, SECTIONS, buildReportPrompt, normalizeBatch, normalizeLabel,
  type Report, type Section, type Competitor,
} from "@/lib/ai/report";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { aiDailyLimit, reportsDailyLimit } from "@/lib/billing/entitlements";
import { logErr } from "@/lib/errors";

export type BatchResult = {
  error?: string;
  retryable?: boolean;
  retryAfterMs?: number;
  sections?: Record<string, Section>;
  competitors?: Competitor[];
  rating?: Report["feasibility_rating"];
  model?: string;
};

const priorSchema = z
  .record(
    z.string(),
    z.object({
      summary: z.string().max(1500),
      points: z.array(z.object({ text: z.string().max(600), label: z.string() })).max(8),
    })
  )
  .refine((o) => Object.keys(o).length <= 18);

const ALL_KEYS = SECTIONS.map((s) => s.key as string);

async function recentReports(supabase: SupabaseClient, userId: string) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabase
    .from("business_analyses").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
  return count ?? 0;
}

export async function generateBatchAction(ideaId: string, batchId: number, prior: unknown): Promise<BatchResult> {
  const batch = BATCHES.find((b) => b.id === batchId);
  if (!batch) return { error: "Unknown report part." };
  const pp = priorSchema.safeParse(prior ?? {});
  if (!pp.success) return { error: "Report progress was invalid. Please start again." };
  const priorSections: Record<string, Section> = {};
  for (const [k, v] of Object.entries(pp.data)) {
    priorSections[k] = { summary: v.summary, points: v.points.map((p) => ({ text: p.text, label: normalizeLabel(p.label) })) };
  }

  const { supabase, user, profile } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const { data: iv } = await supabase.from("interviews").select("answers").eq("idea_id", idea.id).maybeSingle();
  const answers = (iv?.answers ?? {}) as Answers;
  if (answeredCount(answers) < MIN_FOR_REPORT) return { error: "Cover at least " + MIN_FOR_REPORT + " interview topics before generating a report." };

  if (batchId === 1) {
    const cap = await reportsDailyLimit(supabase, user.id);
    if ((await recentReports(supabase, user.id)) >= cap) return { error: "You have reached the limit of " + cap + " reports per day. Try again tomorrow or view plans on the Billing page." };
  }
  if ((await countRecentUsage(supabase, user.id)) + 1 > (await aiDailyLimit(supabase, user.id))) {
    return { error: "Daily AI usage limit reached. Please try again tomorrow." };
  }

  let res;
  try {
    res = await getProvider().chat(
      buildReportPrompt({ idea, profile, answers, keys: batch.keys, prior: priorSections }),
      { temperature: 0.3, maxTokens: 2200 }
    );
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    const status = (e as { status?: number }).status;
    if (status === 429) return { error: "Rate limit reached.", retryable: true, retryAfterMs: (e as { retryAfterMs?: number }).retryAfterMs ?? 20000 };
    await logErr("Report part " + batchId + " request failed:", e);
    return { error: "The AI could not respond right now.", retryable: true, retryAfterMs: 3000 };
  }

  await logUsage(supabase, { userId: user.id, feature: "analysis", model: res.model, promptTokens: res.promptTokens, completionTokens: res.completionTokens });

  try {
    const out = normalizeBatch(extractJson(res.text), batch.keys);
    return { sections: out.sections, competitors: out.competitors, rating: out.feasibility_rating as Report["feasibility_rating"], model: res.model };
  } catch (e) {
    await logErr("Report part " + batchId + " unreadable:", e instanceof Error ? e : new Error("parse"));
    return { error: "The AI gave an unreadable answer for this part.", retryable: true, retryAfterMs: 1000 };
  }
}

export async function saveReportAction(
  ideaId: string,
  payload: { sections: unknown; competitors: unknown; rating: unknown; model: unknown }
): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  let out;
  try {
    out = normalizeBatch({ sections: payload.sections, competitors: payload.competitors, feasibility_rating: payload.rating }, ALL_KEYS);
  } catch {
    return { error: "The report was incomplete, so nothing was saved. Please generate it again." };
  }
  const cap = await reportsDailyLimit(supabase, user.id);
  if ((await recentReports(supabase, user.id)) >= cap) return { error: "You have reached the limit of " + cap + " reports per day. Try again tomorrow." };

  const { data: iv } = await supabase.from("interviews").select("status").eq("idea_id", idea.id).maybeSingle();
  const preliminary = iv?.status !== "completed";
  const report: Report = {
    sections: out.sections, competitors: out.competitors,
    feasibility_rating: out.feasibility_rating as Report["feasibility_rating"],
    preliminary, generated_at: new Date().toISOString(),
  };

  const { count: prev } = await supabase.from("business_analyses").select("id", { count: "exact", head: true }).eq("idea_id", idea.id);
  const { data: saved, error } = await supabase
    .from("business_analyses")
    .insert({
      idea_id: idea.id, user_id: user.id, version: (prev ?? 0) + 1, preliminary, report,
      model: typeof payload.model === "string" ? payload.model.slice(0, 100) : null,
    })
    .select("id").single();
  if (error || !saved) return { error: "The report was generated but could not be saved. Please try again." };

  if (out.competitors.length) {
    await supabase.from("competitors").insert(
      out.competitors.map((c) => ({
        analysis_id: saved.id, idea_id: idea.id, user_id: user.id, name: c.name, competitor_type: c.type,
        description: c.description, strengths: c.strengths, weaknesses: c.weaknesses, label: "ai_estimate", verified: false,
      }))
    );
  }
  if (!preliminary) await supabase.from("business_ideas").update({ status: "analyzed" }).eq("id", idea.id);
  revalidatePath("/dashboard/business-analysis");
  return {};
}
