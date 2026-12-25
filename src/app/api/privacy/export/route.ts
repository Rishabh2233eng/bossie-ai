import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkAll } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// [table, column holding the owner id]
const TABLES: [string, string][] = [
  ["profiles", "id"], ["business_ideas", "user_id"], ["interviews", "user_id"], ["interview_messages", "user_id"],
  ["business_analyses", "user_id"], ["competitors", "user_id"], ["financial_models", "user_id"], ["startup_tasks", "user_id"],
  ["business_plans", "user_id"], ["pitch_decks", "user_id"], ["brand_assets", "user_id"], ["generated_documents", "user_id"],
  ["funding_matches", "user_id"], ["subscriptions", "user_id"], ["payments", "user_id"], ["consents", "user_id"],
  ["data_requests", "user_id"], ["ai_usage_logs", "user_id"], ["compliance_progress", "user_id"], ["video_answers", "user_id"], ["outreach_contacts", "user_id"], ["outreach_messages", "user_id"], ["outreach_events", "user_id"], ["outreach_candidates", "user_id"],
];

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

  const blocked = await checkAll([["export:" + user.id, 3, 3600]]);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 429 });

  // Each query filters by the owner id on purpose: admin accounts can read other people's rows, and must not export them.
  const results = await Promise.all(
    TABLES.map(async ([table, col]) => {
      const { data, error } = await supabase.from(table).select("*").eq(col, user.id).limit(5000);
      return [table, error ? { unavailable: true } : data] as const;
    })
  );

  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email },
    notes: [
      "This file contains the data this service stores about you in its database.",
      "A table marked unavailable could not be read at export time. Contact support if you need it.",
      "Payment card details are handled by Razorpay and are not stored here.",
      "Interview recording FILES are not inside this JSON. Only their transcripts and details are. Ask support if you need the files.",
    ],
    data: Object.fromEntries(results),
  };
  await logAudit({ actorId: user.id, action: "privacy.data_export", entityType: "user", entityId: user.id });

  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="my-data.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
