"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guards";
import { featureDenied } from "@/lib/billing/entitlements";
import { inputsSchema } from "@/lib/validation/financial";

export async function saveModelAction(ideaId: string, inputs: unknown): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  const denied = await featureDenied(supabase, user.id, "financial_planning");
  if (denied) return { error: denied };
  const parsed = inputsSchema.safeParse(inputs);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };

  const { error } = await supabase
    .from("financial_models")
    .upsert({ idea_id: idea.id, user_id: user.id, name: "Base model", inputs: parsed.data }, { onConflict: "idea_id" });
  if (error) return { error: "Could not save your model. Please try again." };
  revalidatePath("/dashboard/financial-planning");
  return {};
}
