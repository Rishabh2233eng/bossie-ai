"use server";

import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { checkAll } from "@/lib/rate-limit";
import { clientIp } from "@/lib/rate-limit";
import { hashToken } from "@/lib/call/room";
import { isTokenShape, cleanName } from "@/lib/call/signal";

// Public: reveals only whether a link is valid and the host's first name.
export async function validateRoomAction(token: string): Promise<{ ok: boolean; host?: string; error?: string }> {
  if (!isTokenShape(token)) return { ok: false };
  const blocked = await checkAll([["roomcheck:" + (await clientIp()), 60, 3600]]);
  if (blocked) return { ok: false, error: blocked };
  if (!adminConfigured()) return { ok: false, error: "Calls are not set up on this server." };
  const admin = adminClient();
  const { data } = await admin.from("interview_rooms").select("user_id,expires_at,ended_at").eq("token_hash", hashToken(token)).maybeSingle();
  if (!data || data.ended_at || new Date(data.expires_at as string).getTime() < Date.now()) return { ok: false };
  const { data: p } = await admin.from("profiles").select("full_name").eq("id", data.user_id).maybeSingle();
  const first = cleanName(String(p?.full_name ?? "")).split(" ")[0];
  return { ok: true, host: first || "A founder" };
}
