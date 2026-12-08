"use server";

import { logErr } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/guards";
import { getProvider, AiNotConfiguredError } from "@/lib/ai/provider";
import { extractJson } from "@/lib/ai/json";
import { answeredCount, MIN_FOR_REPORT, type Answers } from "@/lib/ai/interview";
import { countRecentUsage, logUsage } from "@/lib/ai/usage";
import { limits } from "@/config/limits";
import { aiDailyLimit, featureDenied } from "@/lib/billing/entitlements";
import {
  SPECS, normalizePart, normalizeAll, assembleDeck, normalizeDeckSlides, digest, docTitle, type Kind,
} from "./toolkit";
import { figuresFromInputs } from "./figures";
import { buildToolkitMessages } from "./prompts";

export type PartResult = {
  error?: string;
  retryable?: boolean;
  retryAfterMs?: number;
  content?: Record<string, unknown>;
  model?: string;
};

const kindSchema = z.enum(["names", "branding", "plan", "deck", "marketing"]);
const idSchema = z.string().uuid();
const SAVES_PER_DAY = 20;
const FEATURE_FOR: Record<string, string> = { names: "branding", branding: "branding", plan: "business_plan", deck: "pitch_deck", marketing: "marketing" };


function retryMs(e: unknown): number | undefined {
  const m = e instanceof Error ? /try again in (?:(\d+)m)?([\d.]+)s/i.exec(e.message) : null;
  return m ? Math.ceil((Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000) : undefined;
}
function statusOf(e: unknown): number | undefined {
  const m = e instanceof Error ? /Provider error (\d+)/.exec(e.message) : null;
  return m ? Number(m[1]) : undefined;
}

async function loadFigures(supabase: SupabaseClient, ideaId: string) {
  const { data } = await supabase.from("financial_models").select("inputs").eq("idea_id", ideaId).maybeSingle();
  return data ? figuresFromInputs(data.inputs) : null;
}

async function analysisDigest(supabase: SupabaseClient, ideaId: string): Promise<Record<string, string>> {
  const { data } = await supabase
    .from("business_analyses").select("report").eq("idea_id", ideaId)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  const secs = (data?.report as { sections?: Record<string, { summary?: string }> } | undefined)?.sections ?? {};
  const out: Record<string, string> = {};
  for (const k of ["executive_summary", "usp", "target_customers", "market_analysis", "competitor_analysis", "pricing"]) {
    const s = secs[k]?.summary;
    if (typeof s === "string" && s.trim()) out[k] = s.trim().slice(0, 250);
  }
  return out;
}

export async function generateToolkitPartAction(ideaId: string, kind: string, partId: number, prior: unknown): Promise<PartResult> {
  const k = kindSchema.safeParse(kind);
  if (!k.success || !idSchema.safeParse(ideaId).success) return { error: "Unknown request." };
  const part = SPECS[k.data].parts.find((p) => p.id === partId);
  if (!part) return { error: "Unknown part." };
  if (JSON.stringify(prior ?? {}).length > 60000) return { error: "Progress data was too large. Please start again." };

  const { supabase, user, profile } = await requireUser();
  const denied = await featureDenied(supabase, user.id, FEATURE_FOR[k.data]);
  if (denied) return { error: denied };
  const { data: idea } = await supabase.from("business_ideas").select("id,title,description").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  const { data: iv } = await supabase.from("interviews").select("answers").eq("idea_id", idea.id).maybeSingle();
  const answers = (iv?.answers ?? {}) as Answers;
  if (SPECS[k.data].needsInterview && answeredCount(answers) < MIN_FOR_REPORT) {
    return { error: "Cover at least " + MIN_FOR_REPORT + " interview topics first." };
  }
  if ((await countRecentUsage(supabase, user.id)) + 1 > (await aiDailyLimit(supabase, user.id))) {
    return { error: "Daily AI usage limit reached. Please try again tomorrow." };
  }

  const [analysis, figures] = await Promise.all([analysisDigest(supabase, idea.id), loadFigures(supabase, idea.id)]);
  const messages = buildToolkitMessages({
    kind: k.data, keys: part.keys, idea, profile, answers, analysis, figures, prior: digest(k.data, prior),
  });

  let res;
  try {
    const creative = k.data === "names" || k.data === "marketing" || k.data === "branding";
    res = await getProvider().chat(messages, { temperature: creative ? 0.7 : 0.4, maxTokens: 2400 });
  } catch (e) {
    if (e instanceof AiNotConfiguredError) return { error: e.message };
    await logErr("Toolkit " + k.data + " part " + partId + " request failed:", e);
    if (statusOf(e) === 429) return { error: "Rate limit reached.", retryable: true, retryAfterMs: retryMs(e) ?? 20000 };
    return { error: "The AI could not respond right now.", retryable: true, retryAfterMs: 3000 };
  }

  await logUsage(supabase, {
    userId: user.id, feature: "toolkit_" + k.data, model: res.model,
    promptTokens: res.promptTokens, completionTokens: res.completionTokens,
  });

  try {
    return { content: normalizePart(k.data, extractJson(res.text), part.keys), model: res.model };
  } catch (e) {
    await logErr("Toolkit " + k.data + " part " + partId + " unreadable:", e, res.text.slice(0, 300));
    return { error: "The AI gave an unreadable answer for this part.", retryable: true, retryAfterMs: 1000 };
  }
}

export async function saveToolkitAction(ideaId: string, kind: string, flat: unknown, model?: string): Promise<{ error?: string }> {
  const k = kindSchema.safeParse(kind);
  if (!k.success || !idSchema.safeParse(ideaId).success) return { error: "Unknown request." };
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, FEATURE_FOR[k.data]);
  if (denied) return { error: denied };
  const { data: idea } = await supabase.from("business_ideas").select("id,title").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  let n: Record<string, unknown>;
  try {
    n = normalizeAll(k.data, flat);
  } catch {
    return { error: "The result was incomplete, so nothing was saved. Please generate it again." };
  }

  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count: recent } = await supabase
    .from("generated_documents").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
  if ((recent ?? 0) >= SAVES_PER_DAY) return { error: "You have reached today's limit of " + SAVES_PER_DAY + " generated documents. Try again tomorrow." };

  const kind2: Kind = k.data;
  const now = new Date().toISOString();
  let content: Record<string, unknown>;
  if (kind2 === "plan") content = { sections: n, figures: await loadFigures(supabase, idea.id), generated_at: now };
  else if (kind2 === "deck") content = { slides: assembleDeck(n), figures: await loadFigures(supabase, idea.id), generated_at: now };
  else content = { ...n, generated_at: now };

  const table = kind2 === "plan" ? "business_plans" : kind2 === "deck" ? "pitch_decks" : "brand_assets";
  let countQ = supabase.from(table).select("id", { count: "exact", head: true }).eq("idea_id", idea.id);
  if (table === "brand_assets") countQ = countQ.eq("asset_type", kind2);
  const { count: prev } = await countQ;
  const version = (prev ?? 0) + 1;

  const row: Record<string, unknown> = {
    idea_id: idea.id, user_id: user.id, version, content,
    model: typeof model === "string" ? model.slice(0, 100) : null,
  };
  if (table === "brand_assets") row.asset_type = kind2;

  const { data: saved, error } = await supabase.from(table).insert(row).select("id").single();
  if (error || !saved) return { error: "It was generated but could not be saved. Please try again." };

  const { error: docErr } = await supabase.from("generated_documents").insert({
    idea_id: idea.id, user_id: user.id, kind: kind2, title: docTitle(kind2, idea.title, version), source_id: saved.id,
  });
  if (docErr) await logErr("Library entry failed:", docErr.message);

  revalidatePath("/dashboard", "layout");
  return {};
}

export async function updateDeckAction(deckId: string, slides: unknown): Promise<{ error?: string }> {
  if (!idSchema.safeParse(deckId).success) return { error: "Deck not found." };
  let clean;
  try {
    clean = normalizeDeckSlides(slides);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Invalid slides." };
  }
  const { supabase } = await requireUser();
  const { data: row } = await supabase.from("pitch_decks").select("content").eq("id", deckId).maybeSingle();
  if (!row) return { error: "Deck not found." };
  const { data, error } = await supabase
    .from("pitch_decks").update({ content: { ...(row.content as object), slides: clean } }).eq("id", deckId).select("id");
  if (error || !data || data.length === 0) return { error: "Could not save your changes." };
  revalidatePath("/dashboard", "layout");
  return {};
}
