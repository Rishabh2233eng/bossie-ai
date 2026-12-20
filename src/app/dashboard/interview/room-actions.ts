"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { checkAll } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { newToken, hashToken, ROOM_HOURS } from "@/lib/call/room";

export async function createRoomAction(ideaId: string): Promise<{ error?: string; token?: string; roomId?: string }> {
  if (!z.string().uuid().safeParse(ideaId).success) return { error: "Idea not found." };
  const { supabase, user } = await requireUser();
  const { data: idea } = await supabase.from("business_ideas").select("id").eq("id", ideaId).maybeSingle();
  if (!idea) return { error: "Idea not found." };
  const blocked = await checkAll([["room:" + user.id, 20, 86400]]);
  if (blocked) return { error: blocked };

  await supabase.from("interview_rooms").update({ ended_at: new Date().toISOString() })
    .eq("idea_id", ideaId).eq("user_id", user.id).is("ended_at", null);
  const token = newToken();
  const { data, error } = await supabase.from("interview_rooms").insert({
    user_id: user.id, idea_id: ideaId, token_hash: hashToken(token),
    expires_at: new Date(Date.now() + ROOM_HOURS * 3600 * 1000).toISOString(),
  }).select("id").single();
  if (error || !data) return { error: "Could not create the invite link. Make sure the video call database migration has been run." };
  await logAudit({ actorId: user.id, action: "call.room_created", entityType: "business_idea", entityId: ideaId });
  return { token, roomId: data.id as string };
}

export async function endRoomAction(roomId: string): Promise<{ error?: string }> {
  if (!z.string().uuid().safeParse(roomId).success) return { error: "Not found." };
  const { supabase, user } = await requireUser();
  await supabase.from("interview_rooms").update({ ended_at: new Date().toISOString() }).eq("id", roomId).eq("user_id", user.id);
  return {};
}
