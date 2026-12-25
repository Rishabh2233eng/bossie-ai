import type { SupabaseClient } from "@supabase/supabase-js";
import { effectivePlanCode, type SubRow } from "./status";

export const FEATURE_LABELS: Record<string, string> = {
  business_plan: "The business plan generator",
  branding: "The branding toolkit",
  marketing: "The marketing toolkit",
  pitch_deck: "The pitch deck generator",
  financial_planning: "Financial planning",
  funding: "Funding discovery",
  outreach: "Investor outreach",
  copilot: "The founder copilot",
};

export type Entitlements = {
  planCode: string;
  planName: string;
  maxIdeas: number;
  aiPerDay: number;
  reportsPerDay: number;
  features: string[];
  status: string | null;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

// Used when the database cannot be read: fail closed to the most restricted plan.
const FREE = { planCode: "free", planName: "Free", maxIdeas: 1, aiPerDay: 30, reportsPerDay: 1, features: [] as string[] };

export async function getEntitlements(supabase: SupabaseClient, userId: string): Promise<Entitlements> {
  const { data: sub } = await supabase
    .from("subscriptions").select("plan_code,status,current_period_end,cancel_at_period_end").eq("user_id", userId).maybeSingle();
  const code = effectivePlanCode((sub as SubRow) ?? null);
  const meta = {
    status: (sub?.status as string | undefined) ?? null,
    periodEnd: (sub?.current_period_end as string | undefined) ?? null,
    cancelAtPeriodEnd: sub?.cancel_at_period_end === true,
  };
  const { data: plan } = await supabase
    .from("plans").select("code,name,max_ideas,ai_messages_per_day,reports_per_day,features").eq("code", code).maybeSingle();
  if (!plan) return { ...FREE, ...meta };
  return {
    planCode: String(plan.code),
    planName: String(plan.name),
    maxIdeas: Number(plan.max_ideas) || 1,
    aiPerDay: Number(plan.ai_messages_per_day) || 1,
    reportsPerDay: Number(plan.reports_per_day) || 1,
    features: Array.isArray(plan.features) ? plan.features.map(String) : [],
    ...meta,
  };
}

export async function aiDailyLimit(supabase: SupabaseClient, userId: string): Promise<number> {
  return (await getEntitlements(supabase, userId)).aiPerDay;
}
export async function reportsDailyLimit(supabase: SupabaseClient, userId: string): Promise<number> {
  return (await getEntitlements(supabase, userId)).reportsPerDay;
}

export async function featureDenied(supabase: SupabaseClient, userId: string, feature: string): Promise<string | null> {
  const ent = await getEntitlements(supabase, userId);
  if (ent.features.includes(feature)) return null;
  return (FEATURE_LABELS[feature] ?? "This feature") + " is not included in your " + ent.planName + " plan. You can upgrade on the Billing page.";
}
