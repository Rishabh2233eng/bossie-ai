import type { SupabaseClient } from "@supabase/supabase-js";

export async function countRecentUsage(supabase: SupabaseClient, userId: string) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabase
    .from("ai_usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  return count ?? 0;
}

export async function logUsage(
  supabase: SupabaseClient,
  e: { userId: string; feature: string; model?: string; promptTokens?: number; completionTokens?: number }
) {
  await supabase.from("ai_usage_logs").insert({
    user_id: e.userId,
    feature: e.feature,
    model: e.model ?? null,
    prompt_tokens: e.promptTokens ?? null,
    completion_tokens: e.completionTokens ?? null,
  });
}
