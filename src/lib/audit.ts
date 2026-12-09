import { adminClient, adminConfigured } from "@/lib/supabase/admin";

// Never throws. Keep metadata free of personal data such as emails or message text.
export async function logAudit(e: {
  actorId: string | null;
  action: string;
  entityType?: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
}) {
  if (!adminConfigured()) {
    console.warn("Audit log skipped because SUPABASE_SERVICE_ROLE_KEY is not set:", e.action);
    return;
  }
  try {
    const { error } = await adminClient().from("audit_logs").insert({
      actor_id: e.actorId, action: e.action, entity_type: e.entityType ?? null,
      entity_id: e.entityId ?? null, metadata: e.meta ?? {},
    });
    if (error) console.error("Audit log failed:", error.message);
  } catch (err) {
    console.error("Audit log failed:", err instanceof Error ? err.message : err);
  }
}
