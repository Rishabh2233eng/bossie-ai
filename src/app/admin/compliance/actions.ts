"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { parseItemForm } from "@/lib/validation/compliance";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/types";

const uuid = z.string().uuid();
const STARTERS = [
  "Choosing a business structure", "Business bank account", "GST registration", "Udyam (MSME) registration",
  "Startup India recognition (DPIIT)", "Shops and establishment registration", "FSSAI licence or registration (food businesses)", "Trademark for your brand name",
];
const refresh = () => { revalidatePath("/admin/compliance"); revalidatePath("/dashboard/compliance"); };

export async function saveItemAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireAdmin();
  const p = parseItemForm(fd);
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  const now = new Date().toISOString();
  const row = {
    title: d.title, description: d.description, authority: d.authority, applies_to: d.applies_to, source_url: d.source_url, sort_order: d.sort_order,
    status: d.verify ? "verified" : "draft", last_verified_at: d.verify ? now : null, verified_by: d.verify ? user.id : null,
  };
  const raw = fd.get("id");
  const id = typeof raw === "string" && uuid.safeParse(raw).success ? raw : null;
  if (id) {
    const { data, error } = await supabase.from("compliance_items").update(row).eq("id", id).select("id");
    if (error || !data || data.length === 0) return { error: "Could not save the item." };
  } else {
    const { error } = await supabase.from("compliance_items").insert(row);
    if (error) return { error: "Could not save the item. Make sure the latest database migration has been run." };
  }
  await logAudit({ actorId: user.id, action: "compliance.save" + (d.verify ? ".verify" : ".draft"), entityType: "compliance_item", entityId: id, meta: { title: d.title } });
  refresh();
  redirect("/admin/compliance?saved=" + (d.verify ? "verified" : "draft"));
}

export async function seedDraftsAction(): Promise<{ error?: string; message?: string }> {
  const { supabase, user } = await requireAdmin();
  const { data: ex } = await supabase.from("compliance_items").select("title");
  const have = new Set((ex ?? []).map((r) => String(r.title).toLowerCase()));
  const rows = STARTERS.filter((t) => !have.has(t.toLowerCase())).map((t, i) => ({ title: t, sort_order: (i + 1) * 10, status: "draft" }));
  if (rows.length === 0) return { message: "Those titles are already in the list." };
  const { error } = await supabase.from("compliance_items").insert(rows);
  if (error) return { error: "Could not add them." };
  await logAudit({ actorId: user.id, action: "compliance.seed_titles", entityType: "compliance_item", meta: { count: rows.length } });
  refresh();
  return { message: "Added " + rows.length + " draft titles. Fill in each one from its official source, then verify." };
}

export async function archiveItemAction(id: string): Promise<{ error?: string }> {
  if (!uuid.safeParse(id).success) return { error: "Not found." };
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("compliance_items").update({ status: "archived" }).eq("id", id).select("id");
  if (!data || data.length === 0) return { error: "Not found." };
  await logAudit({ actorId: user.id, action: "compliance.archive", entityType: "compliance_item", entityId: id });
  refresh();
  return {};
}

export async function deleteItemAction(id: string): Promise<{ error?: string }> {
  if (!uuid.safeParse(id).success) return { error: "Not found." };
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("compliance_items").delete().eq("id", id).select("id");
  if (!data || data.length === 0) return { error: "Not found." };
  await logAudit({ actorId: user.id, action: "compliance.delete", entityType: "compliance_item", entityId: id });
  refresh();
  return {};
}
