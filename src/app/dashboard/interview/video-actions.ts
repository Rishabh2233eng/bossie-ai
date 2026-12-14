"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/guards";
import { sttConfigured, transcribeAudio, SttError } from "@/lib/ai/stt";
import { getProvider, AiNotConfiguredError, AiRequestError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { answeredCount, type Answers } from "@/lib/ai/interview";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { aiDailyLimit } from "@/lib/billing/entitlements";
import { checkAll } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { logErr } from "@/lib/errors";
import { POLICY_VERSION } from "@/config/privacy";
import { limits } from "@/config/limits";
import { runInterviewTurn } from "@/lib/interview/turn";
import { normalizeReview, buildReviewMessages } from "@/lib/interview/review";
import { BUCKET, MAX_BYTES, clampDuration, cleanLanguage, cleanTranscript, isUsableTranscript, recordingPath } from "@/lib/interview/video";

type Result = { error?: string; message?: string };
const uuid = z.string().uuid();
const NOT_STT = "Speech-to-text is not set up on this server yet. Add STT_MODEL (and the STT_ settings if needed) to .env.local and restart, or type your answers instead.";

async function hasConsent(supabase: SupabaseClient, userId: string) {
  const { count } = await supabase.from("consents").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("purpose", "recording");
  return (count ?? 0) > 0;
}

async function purgeStalePending(supabase: SupabaseClient, userId: string) {
  const cutoff = new Date(Date.now() - 3600000).toISOString();
  const { data } = await supabase.from("video_answers").select("id,storage_path").eq("user_id", userId).eq("status", "pending").lt("created_at", cutoff).limit(20);
  if (!data || data.length === 0) return;
  const paths = data.map((r) => r.storage_path as string | null).filter((x): x is string => !!x);
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
  await supabase.from("video_answers").delete().in("id", data.map((r) => r.id as string));
}

export async function grantRecordingConsentAction(): Promise<Result> {
  const { supabase, user } = await requireUser();
  if (await hasConsent(supabase, user.id)) return {};
  const { error } = await supabase.from("consents").insert({ user_id: user.id, purpose: "recording", version: POLICY_VERSION });
  if (error) {
    await logErr("Recording consent failed:", new Error(error.message));
    return { error: "Could not save your choice. Make sure the video-interview database migration has been run." };
  }
  await logAudit({ actorId: user.id, action: "privacy.recording_consent" });
  revalidatePath("/dashboard/interview");
  return {};
}

export async function transcribeRecordingAction(
  ideaId: string, recordingId: string, ext: string, durationSec: number, language: string
): Promise<{ error?: string; transcript?: string; removed?: boolean }> {
  if (!uuid.safeParse(ideaId).success || !uuid.safeParse(recordingId).success || !["webm", "mp4"].includes(ext)) return { error: "Invalid request." };
  const { supabase, user } = await requireUser();
  if (!(await hasConsent(supabase, user.id))) return { error: "Please allow recording first." };
  if (!sttConfigured()) return { error: NOT_STT };
  const blocked = await checkAll([["stt:" + user.id, 20, 3600]]);
  if (blocked) return { error: blocked };

  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  let question: string | null = null;
  const { data: iv } = await supabase.from("interviews").select("id").eq("idea_id", idea.id).maybeSingle();
  if (iv) {
    const { data: last } = await supabase.from("interview_messages").select("content").eq("interview_id", iv.id).eq("role", "assistant")
      .order("created_at", { ascending: false }).limit(1).maybeSingle();
    question = typeof last?.content === "string" ? last.content.slice(0, 1500) : null;
  }
  await purgeStalePending(supabase, user.id);

  const path = recordingPath(user.id, recordingId, ext);
  const dl = await supabase.storage.from(BUCKET).download(path);
  if (dl.error || !dl.data) return { error: "We could not find your uploaded recording. Please record again.", removed: true };
  const blob = dl.data;
  if (blob.size > MAX_BYTES) {
    await supabase.storage.from(BUCKET).remove([path]);
    return { error: "That recording is too large. Record a shorter answer.", removed: true };
  }

  const lang = cleanLanguage(language);
  const { error: insErr } = await supabase.from("video_answers").upsert(
    {
      id: recordingId, user_id: user.id, idea_id: idea.id, question, storage_path: path, mime_type: (blob.type || "").slice(0, 60) || null,
      duration_seconds: clampDuration(durationSec), size_bytes: blob.size, language: lang || null, status: "pending",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (insErr) {
    await logErr("Recording row failed:", new Error(insErr.message));
    return { error: "Could not save the recording details. Make sure the video-interview database migration has been run." };
  }

  let text: string;
  try {
    text = (await transcribeAudio(blob, "answer." + ext, lang || undefined)).text;
  } catch (e) {
    await logErr("Transcription failed:", e);
    if (e instanceof SttError && e.status === 429) {
      const s = Math.ceil((e.retryAfterMs ?? 20000) / 1000);
      return { error: "The speech service is busy. Wait about " + s + " seconds and press Use this recording again." };
    }
    return { error: "We could not turn your speech into text right now. Press Use this recording to try again, or type your answer." };
  }
  await logUsage(supabase, { userId: user.id, feature: "transcription", model: process.env.STT_MODEL });

  const clean = cleanTranscript(text, limits.maxUserMessageChars);
  if (!isUsableTranscript(clean)) {
    await supabase.storage.from(BUCKET).remove([path]);
    await supabase.from("video_answers").delete().eq("id", recordingId).eq("user_id", user.id);
    return { error: "We could not hear any speech in that recording. Check your microphone, speak a little louder and try again.", removed: true };
  }
  await supabase.from("video_answers").update({ transcript: clean }).eq("id", recordingId).eq("user_id", user.id);
  return { transcript: clean };
}

export async function submitVideoAnswerAction(ideaId: string, recordingId: string, transcript: string): Promise<Result> {
  if (!uuid.safeParse(ideaId).success || !uuid.safeParse(recordingId).success) return { error: "Invalid request." };
  const text = cleanTranscript(transcript, limits.maxUserMessageChars);
  if (!isUsableTranscript(text)) return { error: "Please enter your answer." };
  const { supabase, user } = await requireUser();

  // Claim the recording first so a double click cannot send the same answer twice
  const { data: claimed } = await supabase.from("video_answers").update({ status: "submitted" })
    .eq("id", recordingId).eq("user_id", user.id).eq("idea_id", ideaId).eq("status", "pending").select("id,transcript");
  if (!claimed || claimed.length === 0) return { error: "This recording was already sent, or no longer exists." };
  const original = (claimed[0].transcript as string | null) ?? null;

  const r = await runInterviewTurn(ideaId, text);
  if (r.error || !r.userMessageId) {
    await supabase.from("video_answers").update({ status: "pending" }).eq("id", recordingId).eq("user_id", user.id);
    return { error: r.error ?? "Could not send your answer. Please try again." };
  }
  await supabase.from("video_answers").update({
    transcript: text, transcript_edited: original !== null && original !== text, feedback: r.feedback ?? null, message_id: r.userMessageId,
  }).eq("id", recordingId).eq("user_id", user.id);
  revalidatePath("/dashboard/interview");
  return {};
}

export async function deleteRecordingAction(id: string): Promise<Result> {
  if (!uuid.safeParse(id).success) return { error: "Recording not found." };
  const { supabase, user } = await requireUser();
  const { data: row } = await supabase.from("video_answers").select("id,status,storage_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!row) return { error: "Recording not found." };
  if (row.storage_path) {
    const rm = await supabase.storage.from(BUCKET).remove([row.storage_path as string]);
    if (rm.error) return { error: "Could not delete the file. Please try again." };
  }
  if (row.status === "pending") await supabase.from("video_answers").delete().eq("id", id).eq("user_id", user.id);
  else await supabase.from("video_answers").update({ storage_path: null }).eq("id", id).eq("user_id", user.id);
  revalidatePath("/dashboard/interview");
  return { message: "Recording deleted." };
}

export async function deleteAllRecordingsAction(): Promise<Result> {
  const { supabase, user } = await requireUser();
  const { data: rows } = await supabase.from("video_answers").select("storage_path").eq("user_id", user.id).limit(1000);
  const paths = (rows ?? []).map((r) => r.storage_path as string | null).filter((x): x is string => !!x);
  for (let i = 0; i < paths.length; i += 100) {
    const rm = await supabase.storage.from(BUCKET).remove(paths.slice(i, i + 100));
    if (rm.error) return { error: "Could not delete every file. Please try again." };
  }
  await supabase.from("video_answers").delete().eq("user_id", user.id).eq("status", "pending");
  await supabase.from("video_answers").update({ storage_path: null }).eq("user_id", user.id);
  await logAudit({ actorId: user.id, action: "privacy.recordings_deleted_all", meta: { files: paths.length } });
  revalidatePath("/dashboard/interview");
  return { message: paths.length + " recording file(s) deleted. Your transcripts and interview answers were kept." };
}

export async function generateReviewAction(ideaId: string): Promise<Result> {
  if (!uuid.safeParse(ideaId).success) return { error: "Idea not found." };
  const { supabase, user } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const { data: iv } = await supabase.from("interviews").select("id,answers").eq("idea_id", idea.id).maybeSingle();
  const answers = (iv?.answers ?? {}) as Answers;
  if (!iv || answeredCount(answers) < 3) return { error: "Cover at least 3 interview topics before generating a review." };

  const blocked = await checkAll([["review:" + user.id, 10, 86400]]);
  if (blocked) return { error: blocked };
  if ((await countRecentUsage(supabase, user.id)) >= (await aiDailyLimit(supabase, user.id))) return { error: "Daily AI usage limit reached. Please try again tomorrow." };

  const { data: spoken } = await supabase.from("video_answers").select("question,transcript,feedback")
    .eq("idea_id", idea.id).eq("status", "submitted").order("created_at", { ascending: true }).limit(20);

  let res;
  try {
    res = await getProvider().chat(
      buildReviewMessages({ idea, answers, spoken: (spoken ?? []).map((s) => ({ question: s.question as string | null, transcript: s.transcript as string | null, feedback: s.feedback as string | null })) }),
      { temperature: 0.3, maxTokens: 1500 }
    );
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    await logErr("Interview review failed:", e);
    if (e instanceof AiRequestError && e.status === 429) return { error: "The AI provider is busy. Wait a minute and try again." };
    return { error: "The AI could not respond right now. Please try again." };
  }
  await logUsage(supabase, { userId: user.id, feature: "interview_review", model: res.model, promptTokens: res.promptTokens, completionTokens: res.completionTokens });

  let review;
  try {
    review = normalizeReview(extractJson(res.text));
  } catch (e) {
    await logErr("Interview review unreadable:", e instanceof Error ? e : new Error("parse"));
    return { error: "The AI gave an unreadable review. Please try again." };
  }
  const { error } = await supabase.from("interviews").update({ review, review_at: review.generated_at }).eq("id", iv.id);
  if (error) return { error: "The review was generated but could not be saved. Make sure the video-interview migration has been run." };
  revalidatePath("/dashboard/interview");
  return { message: "Review ready." };
}
