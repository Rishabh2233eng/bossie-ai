"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { featureDenied } from "@/lib/billing/entitlements";

const idSchema = z.string().uuid();

export async function toggleSaveAction(ideaId: string, sourceId: string, save: boolean): Promise<{ error?: string }> {
  if (!idSchema.safeParse(ideaId).success || !idSchema.safeParse(sourceId).success) return { error: "Listing not found." };
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "funding");
  if (denied) return { error: denied };
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  if (save) {
    const { data: src } = await supabase.from("funding_sources").select("id").eq("id", sourceId).eq("status", "verified").maybeSingle();
    if (!src) return { error: "That listing is no longer available." };
    const { error } = await supabase
      .from("funding_matches")
      .upsert({ user_id: user.id, idea_id: idea.id, funding_source_id: sourceId }, { onConflict: "idea_id,funding_source_id", ignoreDuplicates: true });
    if (error) return { error: "Could not save the listing." };
  } else {
    const { error } = await supabase.from("funding_matches").delete().eq("idea_id", idea.id).eq("funding_source_id", sourceId);
    if (error) return { error: "Could not remove the listing." };
  }
  revalidatePath("/dashboard/funding");
  return {};
}
