import { logErr } from "@/lib/errors";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/lib/payments/verify";
import { processWebhook } from "@/lib/billing/webhook";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !adminConfigured()) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });

  const raw = await req.text();
  if (raw.length > 1_000_000) return NextResponse.json({ error: "Too large." }, { status: 413 });
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event: Parameters<typeof processWebhook>[1];
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const admin = adminClient();
  const eventId = req.headers.get("x-razorpay-event-id");
  if (eventId) {
    const { data: seen } = await admin.from("webhook_events").select("event_id").eq("event_id", eventId).maybeSingle();
    if (seen) return NextResponse.json({ ok: true, duplicate: true });
  }
  try {
    const outcome = await processWebhook(admin, event);
    if (eventId) await admin.from("webhook_events").insert({ event_id: eventId, event: event.event ?? null });
    return NextResponse.json({ ok: true, outcome });
  } catch (e) {
    await logErr("Webhook processing failed:", e);
    return NextResponse.json({ error: "Processing failed." }, { status: 500 }); // Razorpay will retry
  }
}
