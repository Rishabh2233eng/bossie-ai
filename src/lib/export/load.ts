import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Kind } from "@/lib/toolkit/toolkit";

const typeSchema = z.enum(["names", "branding", "plan", "deck", "marketing"]);
const idSchema = z.string().uuid();

export type Loaded =
  | { status: 400 | 401 | 404; error: string }
  | { status: 200; kind: Kind; content: unknown; version: number; ideaTitle: string };

export async function loadDocument(type: string | null, id: string | null): Promise<Loaded> {
  const t = typeSchema.safeParse(type);
  const i = idSchema.safeParse(id);
  if (!t.success || !i.success) return { status: 400, error: "Bad request" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { status: 401, error: "Please log in." };
  const { data: prof } = await supabase.from("profiles").select("suspended").eq("id", user.id).maybeSingle();
  if (prof?.suspended === true) return { status: 401, error: "This account is suspended." };

  const kind = t.data;
  const table = kind === "plan" ? "business_plans" : kind === "deck" ? "pitch_decks" : "brand_assets";
  let q = supabase.from(table).select("id,idea_id,version,content").eq("id", i.data);
  if (table === "brand_assets") q = q.eq("asset_type", kind);
  const { data } = await q.maybeSingle();
  if (!data) return { status: 404, error: "Not found" };

  const { data: idea } = await supabase.from("business_ideas").select("title").eq("id", data.idea_id).maybeSingle();
  return { status: 200, kind, content: data.content, version: Number(data.version), ideaTitle: (idea?.title as string) ?? "Business idea" };
}
