"use server";

import { logErr } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { getProvider, AiNotConfiguredError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import {
  buildSystemPrompt, mergeAnswers, progressOf, answeredCount, turnSchema,
  CATEGORY_KEYS, MIN_FOR_REPORT, MAX_ANSWER_CHARS, type Answers,
} from "@/lib/ai/interview";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { limits } from "@/config/limits";
import { aiDailyLimit } from "@/lib/billing/entitlements";

type Result = { error?: string };

async function runTurn(ideaId: string, rawText: string): Promise<Result> {
  const text = rawText.trim();
  if (!text) return { error: "Please type an answer." };
  if (text.length > limits.maxUserMessageChars) {
    return { error: "Please keep your message under " + limits.maxUserMessageChars + " characters." };
  }

  const { supabase, user, profile } = await requireUser();
  const { data: idea } = await supabase
    .from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  let { data: interview } = await supabase
    .from("interviews").select("id,answers").eq("idea_id", idea.id).maybeSingle();
  if (!interview) {
    const { data: created, error } = await supabase
      .from("interviews").insert({ idea_id: idea.id, user_id: user.id }).select("id,answers").single();
    if (error || !created) return { error: "Could not start the interview." };
    interview = created;
  }

  const used = await countRecentUsage(supabase, user.id);
  if (used >= (await aiDailyLimit(supabase, user.id))) return { error: "Daily AI usage limit reached. Please try again tomorrow." };

  const { data: hist } = await supabase
    .from("interview_messages").select("role,content").eq("interview_id", interview.id)
    .order("created_at", { ascending: false }).limit(limits.historyMessagesSent);
  const history = (hist ?? []).reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content as string }));

  const answers = (interview.answers ?? {}) as Answers;
  let result;
  try {
    const provider = getProvider();
    result = await provider.chat([
      { role: "system", content: buildSystemPrompt({ idea, profile, answers }) },
      ...history,
      { role: "user", content: text },
    ]);
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    await logErr("AI request failed:", e);
    return { error: "The AI could not respond right now. Please try again." };
  }

  let turn;
  try {
    turn = turnSchema.parse(extractJson(result.text));
  } catch (e) {
    await logErr("AI response unreadable:", e, result.text.slice(0, 300));
    return { error: "The AI gave an unreadable answer. Please send your message again." };
  }

  const merged = mergeAnswers(answers, turn.updates);
  const t = Date.now();
  const { error: insErr } = await supabase.from("interview_messages").insert([
    { interview_id: interview.id, user_id: user.id, role: "user", content: text, created_at: new Date(t).toISOString() },
    { interview_id: interview.id, user_id: user.id, role: "assistant", content: turn.next_question, created_at: new Date(t + 1).toISOString() },
  ]);
  if (insErr) return { error: "Could not save your message. Please try again." };

  await supabase.from("interviews")
    .update({ answers: merged, progress: progressOf(merged), status: "active" }).eq("id", interview.id);
  await logUsage(supabase, {
    userId: user.id, feature: "interview", model: result.model,
    promptTokens: result.promptTokens, completionTokens: result.completionTokens,
  });
  revalidatePath("/dashboard/interview");
  return {};
}

export async function sendMessageAction(ideaId: string, text: string): Promise<Result> {
  return runTurn(ideaId, text);
}

export async function startInterviewAction(ideaId: string): Promise<Result> {
  const { supabase } = await requireUser();
  const { data: idea } = await supabase
    .from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const { data: iv } = await supabase.from("interviews").select("id").eq("idea_id", idea.id).maybeSingle();
  if (iv) {
    const { count } = await supabase
      .from("interview_messages").select("id", { count: "exact", head: true }).eq("interview_id", iv.id);
    if ((count ?? 0) > 0) return {};
  }
  return runTurn(ideaId, "My business idea is: " + idea.title + ". " + (idea.description ?? ""));
}

export async function updateAnswerAction(ideaId: string, key: string, value: string): Promise<Result> {
  if (!CATEGORY_KEYS.includes(key)) return { error: "Unknown question category." };
  const v = value.trim();
  if (v.length > MAX_ANSWER_CHARS) return { error: "Answer is too long (max " + MAX_ANSWER_CHARS + " characters)." };
  const { supabase } = await requireUser();
  const { data: iv } = await supabase
    .from("interviews").select("id,answers").eq("idea_id", ideaId).maybeSingle();
  if (!iv) return { error: "Interview not found." };
  const answers = { ...((iv.answers ?? {}) as Record<string, string>) };
  if (v) answers[key] = v; else delete answers[key];
  const { error } = await supabase.from("interviews")
    .update({ answers, progress: progressOf(answers as Answers) }).eq("id", iv.id);
  if (error) return { error: "Could not save your edit." };
  revalidatePath("/dashboard/interview");
  return {};
}

export async function finishInterviewAction(ideaId: string): Promise<Result> {
  const { supabase } = await requireUser();
  const { data: iv } = await supabase
    .from("interviews").select("id,answers").eq("idea_id", ideaId).maybeSingle();
  if (!iv) return { error: "Interview not found." };
  if (answeredCount((iv.answers ?? {}) as Answers) < MIN_FOR_REPORT) {
    return { error: "Answer at least " + MIN_FOR_REPORT + " topics before finishing." };
  }
  await supabase.from("interviews").update({ status: "completed" }).eq("id", iv.id);
  revalidatePath("/dashboard/interview");
  return {};
}
