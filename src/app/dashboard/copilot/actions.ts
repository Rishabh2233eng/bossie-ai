"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { featureDenied, aiDailyLimit } from "@/lib/billing/entitlements";
import { getProvider, AiNotConfiguredError, AiRequestError } from "@/lib/ai/provider";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { checkAll } from "@/lib/rate-limit";
import { logErr } from "@/lib/errors";
import { figuresFromInputs } from "@/lib/toolkit/figures";
import type { Answers } from "@/lib/ai/interview";
import { cleanHistory, cleanQuestion, buildCopilotMessages } from "@/lib/copilot";

export async function askCopilotAction(ideaId: string, history: unknown, question: string): Promise<{ error?: string; answer?: string }> {
  if (!z.string().uuid().safeParse(ideaId).success) return { error: "Idea not found." };
  const q = cleanQuestion(question);
  if (q.length < 2) return { error: "Please type a question." };
  const { supabase, user, profile } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "copilot");
  if (denied) return { error: denied };
  const blocked = await checkAll([["copilot:" + user.id, 30, 3600]]);
  if (blocked) return { error: blocked };
  if ((await countRecentUsage(supabase, user.id)) >= (await aiDailyLimit(supabase, user.id))) return { error: "Daily AI usage limit reached. Please try again tomorrow." };

  const { data: idea } = await supabase.from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const [iv, an, fm] = await Promise.all([
    supabase.from("interviews").select("answers").eq("idea_id", idea.id).maybeSingle(),
    supabase.from("business_analyses").select("report").eq("idea_id", idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("financial_models").select("inputs").eq("idea_id", idea.id).maybeSingle(),
  ]);
  const secs = (an.data?.report as { sections?: Record<string, { summary?: string }> } | undefined)?.sections ?? {};
  const analysis: Record<string, string> = {};
  for (const k of ["executive_summary", "usp", "target_customers", "pricing", "risk_assessment"]) {
    const t = secs[k]?.summary;
    if (typeof t === "string" && t.trim()) analysis[k] = t.trim().slice(0, 250);
  }
  const messages = buildCopilotMessages(
    { idea, location: [profile?.city, profile?.state].filter(Boolean).join(", ") || "India", stage: profile?.business_stage ?? null,
      answers: (iv.data?.answers ?? {}) as Answers, analysis, figures: fm.data ? figuresFromInputs(fm.data.inputs) : null },
    cleanHistory(history), q
  );
  try {
    const res = await getProvider().chat(messages, { temperature: 0.4, maxTokens: 700 });
    await logUsage(supabase, { userId: user.id, feature: "copilot", model: res.model, promptTokens: res.promptTokens, completionTokens: res.completionTokens });
    return { answer: res.text.trim().slice(0, 3000) };
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    if (e instanceof AiRequestError && e.status === 429) return { error: "The AI provider is busy. Wait a moment and ask again." };
    await logErr("Copilot request failed:", e);
    return { error: "The AI could not answer right now. Please try again." };
  }
}
