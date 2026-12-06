"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/auth/guards";
import { parseFundingForm } from "@/lib/validation/funding";
import type { ActionState } from "@/types";

const idSchema = z.string().uuid();

function refresh() {
  revalidatePath("/admin/funding-sources");
  revalidatePath("/dashboard/funding");
}

async function audit(supabase: SupabaseClient, actor: string, action: string, entityId: string | null, meta: Record<string, unknown>) {
  const { error } = await supabase.from("audit_logs").insert({
    actor_id: actor, action, entity_type: "funding_source", entity_id: entityId, metadata: meta,
  });
  if (error) console.error("Audit log failed:", error.message);
}

export async function saveSourceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireAdmin();
  const parsed = parseFundingForm(fd);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const now = new Date().toISOString();

  const row = {
    organization: d.organization, name: d.name, funding_type: d.funding_type,
    industries: d.industries, stages: d.stages, states: d.states,
    eligibility: d.eligibility, geographic_notes: d.geographic_notes,
    min_amount_inr: d.min_amount_inr, max_amount_inr: d.max_amount_inr,
    deadline: d.deadline, website_url: d.website_url, application_url: d.application_url,
    source_name: d.source_name, source_url: d.source_url,
    status: d.verify ? "verified" : "draft",
    last_verified_at: d.verify ? now : null,
    verified_by: d.verify ? user.id : null,
  };

  const rawId = fd.get("id");
  const id = typeof rawId === "string" && idSchema.safeParse(rawId).success ? rawId : null;
  let entityId = id;

  if (id) {
    const { data, error } = await supabase.from("funding_sources").update(row).eq("id", id).select("id");
    if (error || !data || data.length === 0) {
      console.error("Funding update failed:", error?.message);
      return { error: "Could not save the listing. Please try again." };
    }
  } else {
    const { data, error } = await supabase.from("funding_sources").insert({ ...row, created_by: user.id }).select("id").single();
    if (error || !data) {
      console.error("Funding insert failed:", error?.message);
      return { error: "Could not save the listing. Please try again." };
    }
    entityId = data.id;
  }

  await audit(supabase, user.id, "funding_source." + (id ? "update" : "create") + (d.verify ? ".verify" : ".draft"), entityId, {
    organization: d.organization, name: d.name, source_url: d.source_url,
  });
  refresh();
  redirect("/admin/funding-sources?saved=" + (d.verify ? "verified" : "draft"));
}

export async function archiveSourceAction(id: string): Promise<{ error?: string }> {
  if (!idSchema.safeParse(id).success) return { error: "Listing not found." };
  const { supabase, user } = await requireAdmin();
  const { data, error } = await supabase.from("funding_sources").update({ status: "archived" }).eq("id", id).select("id,organization,name");
  if (error || !data || data.length === 0) return { error: "Could not archive the listing." };
  await audit(supabase, user.id, "funding_source.archive", id, { organization: data[0].organization, name: data[0].name });
  refresh();
  return {};
}

export async function deleteSourceAction(id: string): Promise<{ error?: string }> {
  if (!idSchema.safeParse(id).success) return { error: "Listing not found." };
  const { supabase, user } = await requireAdmin();
  const { data, error } = await supabase.from("funding_sources").delete().eq("id", id).select("id,organization,name");
  if (error || !data || data.length === 0) return { error: "Could not delete the listing." };
  await audit(supabase, user.id, "funding_source.delete", id, { organization: data[0].organization, name: data[0].name });
  refresh();
  return {};
}
