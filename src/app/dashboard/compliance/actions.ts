"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";

const uuid = z.string().uuid();

export async function toggleItemAction(ideaId: string, itemId: string, done: boolean): Promise<{ error?: string }> {
  if (!uuid.safeParse(ideaId).success || !uuid.safeParse(itemId).success) return { error: "Not found." };
  const { supabase, user } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  if (done) {
    const { data: item } = await supabase.from("compliance_items").select("id").eq("id", itemId).eq("status", "verified").maybeSingle();
    if (!item) return { error: "That item is no longer available." };
    const { error } = await supabase.from("compliance_progress").upsert({ user_id: user.id, idea_id: ideaId, item_id: itemId }, { onConflict: "idea_id,item_id", ignoreDuplicates: true });
    if (error) return { error: "Could not save." };
  } else {
    const { error } = await supabase.from("compliance_progress").delete().eq("idea_id", ideaId).eq("item_id", itemId);
    if (error) return { error: "Could not save." };
  }
  revalidatePath("/dashboard/compliance");
  return {};
}
