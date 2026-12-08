import Link from "next/link";
import type { ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEntitlements, FEATURE_LABELS } from "./entitlements";
import { formatINR } from "@/lib/utils";

// Returns null when the user's plan includes the feature, otherwise an upgrade notice to show instead of the page.
export async function gateFeature(supabase: SupabaseClient, userId: string, feature: string): Promise<ReactNode | null> {
  const ent = await getEntitlements(supabase, userId);
  if (ent.features.includes(feature)) return null;
  const { data } = await supabase
    .from("plans").select("name,price_inr").eq("active", true).contains("features", [feature])
    .order("price_inr", { ascending: true }).limit(1).maybeSingle();
  return (
    <div className="max-w-xl space-y-3 rounded-2xl border border-border bg-background p-6">
      <h1 className="text-xl font-bold text-primary">{FEATURE_LABELS[feature] ?? "This feature"} is a paid feature</h1>
      <p className="text-sm text-muted-foreground">
        Your current plan is {ent.planName}.
        {data ? " This feature is included from the " + data.name + " plan (" + formatINR(Number(data.price_inr)) + " per month)." : ""}
      </p>
      <Link href="/dashboard/billing" className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90">View plans</Link>
    </div>
  );
}
