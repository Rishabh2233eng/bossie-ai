"use server";

import { logErr } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { getProvider, AiNotConfiguredError, AiRequestError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { answeredCount, MIN_FOR_REPORT, type Answers } from "@/lib/ai/interview";
import { BATCHES, buildReportPrompt, normalizeBatch, type Report, type Section, type Competitor } from "@/lib/ai/report";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { limits } from "@/config/limits";
import { aiDailyLimit, reportsDailyLimit } from "@/lib/billing/entitlements";

type Result = { error?: string };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function generateReportAction(ideaId: string): Promise<Result> {
  const { supabase, user, profile } = await requireUser();

  const { data: idea } = await supabase
    .from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  const { data: iv } = await supabase
    .from("interviews").select("answers,status").eq("idea_id", idea.id).maybeSingle();
  const answers = (iv?.answers ?? {}) as Answers;
  if (answeredCount(answers) < MIN_FOR_REPORT) {
    return { error: "Cover at least " + MIN_FOR_REPORT + " interview topics before generating a report." };
  }

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: recent } = await supabase
    .from("business_analyses").select("id", { count: "exact", head: true })
    .eq("user_id", user.id).gte("created_at", since);
  if ((recent ?? 0) >= (await reportsDailyLimit(supabase, user.id))) {
    return { error: "You have reached the limit of " + (await reportsDailyLimit(supabase, user.id)) + " reports per day. Try again tomorrow." };
  }
  const used = await countRecentUsage(supabase, user.id);
  if (used + BATCHES.length * 2 > (await aiDailyLimit(supabase, user.id))) {
    return { error: "Daily AI usage limit reached. Please try again tomorrow." };
  }

  let provider;
  try {
    provider = getProvider();
  } catch (e) {
    return { error: e instanceof AiNotConfiguredError ? e.message : "AI is unavailable." };
  }

  const sections: Record<string, Section> = {};
  let competitors: Competitor[] = [];
  let rating: Report["feasibility_rating"] = null;
  let model = "";
  let rateLimited = false;

  for (const batch of BATCHES) {
    let done = false;
    for (let attempt = 0; attempt < 5 && !done; attempt++) {
      try {
        const res = await provider.chat(
          buildReportPrompt({ idea, profile, answers, keys: batch.keys, prior: sections }),
          { temperature: 0.3, maxTokens: 2500 }
        );
        model = res.model;
        await logUsage(supabase, {
          userId: user.id, feature: "analysis", model: res.model,
          promptTokens: res.promptTokens, completionTokens: res.completionTokens,
        });
        const out = normalizeBatch(extractJson(res.text), batch.keys);
        Object.assign(sections, out.sections);
        if (out.competitors.length) competitors = out.competitors;
        if (out.feasibility_rating) rating = out.feasibility_rating as Report["feasibility_rating"];
        done = true;
      } catch (e) {
        await logErr("Report batch " + batch.id + " attempt " + (attempt + 1) + " failed:", e);
        const limited = e instanceof AiRequestError && e.status === 429;
        if (limited) rateLimited = true;
        if (attempt < 4) await sleep(Math.min(limited ? ((e as AiRequestError).retryAfterMs ?? 20000) + 1500 : 1000, 65000));
      }
    }
    if (!done) {
      return {
        error: rateLimited
          ? "The AI provider's rate limit was reached. Nothing was saved. Wait a minute and try again, or use a model or plan with higher limits."
          : "The AI could not complete the report (part " + batch.id + " of " + BATCHES.length + "). Nothing was saved. Please try again.",
      };
    }
    await sleep(3000);
  }

  const preliminary = iv?.status !== "completed";
  const report: Report = { sections, competitors, feasibility_rating: rating, preliminary, generated_at: new Date().toISOString() };

  const { count: prev } = await supabase
    .from("business_analyses").select("id", { count: "exact", head: true }).eq("idea_id", idea.id);
  const { data: saved, error } = await supabase
    .from("business_analyses")
    .insert({ idea_id: idea.id, user_id: user.id, version: (prev ?? 0) + 1, preliminary, report, model })
    .select("id").single();
  if (error || !saved) return { error: "The report was generated but could not be saved. Please try again." };

  if (competitors.length) {
    await supabase.from("competitors").insert(
      competitors.map((c) => ({
        analysis_id: saved.id, idea_id: idea.id, user_id: user.id,
        name: c.name, competitor_type: c.type, description: c.description,
        strengths: c.strengths, weaknesses: c.weaknesses, label: "ai_estimate", verified: false,
      }))
    );
  }
  if (!preliminary) await supabase.from("business_ideas").update({ status: "analyzed" }).eq("id", idea.id);

  revalidatePath("/dashboard/business-analysis");
  return {};
}
