import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { getProvider, AiNotConfiguredError, AiRequestError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { buildSystemPrompt, mergeAnswers, progressOf, turnSchema, type Answers } from "@/lib/ai/interview";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { aiDailyLimit } from "@/lib/billing/entitlements";
import { logErr } from "@/lib/errors";
import { limits } from "@/config/limits";

const videoTurnSchema = turnSchema.extend({ feedback: z.string().optional() });

const SPOKEN_RULES = [
  "This answer was spoken and transcribed by speech-to-text, so it may contain mistakes or filler words. Interpret it generously and never penalise accent, grammar or language.",
  'Add one more key to the JSON object: "feedback": one or two sentences of specific, constructive feedback on the CONTENT of the founder\'s last answer (what was clear, and what detail is still missing).',
  "Never comment on appearance, voice, accent, confidence, emotions or personality.",
].join("\n");

export type TurnResult = { error?: string; userMessageId?: string; feedback?: string };

// Runs one interview turn for a spoken answer. Mirrors the text interview and adds short content feedback.
export async function runInterviewTurn(ideaId: string, rawText: string): Promise<TurnResult> {
  const text = rawText.trim();
  if (!text) return { error: "Please enter an answer." };
  if (text.length > limits.maxUserMessageChars) return { error: "Please keep your answer under " + limits.maxUserMessageChars + " characters." };

  const { supabase, user, profile } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  let { data: interview } = await supabase.from("interviews").select("id,answers").eq("idea_id", idea.id).maybeSingle();
  if (!interview) {
    const { data: created, error } = await supabase.from("interviews").insert({ idea_id: idea.id, user_id: user.id }).select("id,answers").single();
    if (error || !created) return { error: "Could not start the interview." };
    interview = created;
  }

  const used = await countRecentUsage(supabase, user.id);
  if (used >= (await aiDailyLimit(supabase, user.id))) return { error: "Daily AI usage limit reached. Please try again tomorrow or view plans on the Billing page." };

  const { data: hist } = await supabase.from("interview_messages").select("role,content").eq("interview_id", interview.id)
    .order("created_at", { ascending: false }).limit(limits.historyMessagesSent);
  const history = (hist ?? []).reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content as string }));
  const answers = (interview.answers ?? {}) as Answers;

  let result;
  try {
    result = await getProvider().chat([
      { role: "system", content: buildSystemPrompt({ idea, profile, answers }) + "\n" + SPOKEN_RULES },
      ...history,
      { role: "user", content: text },
    ]);
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    await logErr("Video interview AI request failed:", e);
    if (e instanceof AiRequestError && e.status === 429) {
      const s = Math.ceil((e.retryAfterMs ?? 20000) / 1000);
      return { error: "The AI provider is busy (rate limit). Wait about " + s + " seconds and press Send answer again. Your transcript is kept." };
    }
    return { error: "The AI could not respond right now. Your transcript is kept, so press Send answer to try again." };
  }

  let turn;
  try {
    turn = videoTurnSchema.parse(extractJson(result.text));
  } catch (e) {
    await logErr("Video interview AI response unreadable:", e instanceof Error ? e : new Error("parse"));
    return { error: "The AI gave an unreadable answer. Press Send answer to try again." };
  }

  const merged = mergeAnswers(answers, turn.updates);
  const t = Date.now();
  const { data: rows, error: insErr } = await supabase.from("interview_messages").insert([
    { interview_id: interview.id, user_id: user.id, role: "user", content: text, created_at: new Date(t).toISOString() },
    { interview_id: interview.id, user_id: user.id, role: "assistant", content: turn.next_question, created_at: new Date(t + 1).toISOString() },
  ]).select("id,role");
  if (insErr) return { error: "Could not save your answer. Please try again." };

  await supabase.from("interviews").update({ answers: merged, progress: progressOf(merged), status: "active" }).eq("id", interview.id);
  await logUsage(supabase, {
    userId: user.id, feature: "interview", model: result.model,
    promptTokens: result.promptTokens, completionTokens: result.completionTokens,
  });
  revalidatePath("/dashboard/interview");
  const userRow = (rows ?? []).find((r) => r.role === "user");
  return { userMessageId: userRow?.id as string | undefined, feedback: (turn.feedback ?? "").trim().slice(0, 500) || undefined };
}
