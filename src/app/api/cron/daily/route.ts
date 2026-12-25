import { NextResponse, type NextRequest } from "next/server";
import { adminConfigured } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/payments/verify";
import { notifyConfigured } from "@/lib/notify/email";
import { runDaily } from "@/lib/notify/run";
import { logErr } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called once a day by the hosting scheduler. Add ?dry=1 to count without sending.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !adminConfigured()) return NextResponse.json({ error: "Not configured." }, { status: 503 });
  if (!safeEqual(req.headers.get("authorization") ?? "", "Bearer " + secret)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const dry = req.nextUrl.searchParams.get("dry") === "1";
  if (!dry && !notifyConfigured()) return NextResponse.json({ error: "Email is not configured." }, { status: 503 });
  try {
    return NextResponse.json({ ok: true, ...(await runDaily(dry)) });
  } catch (e) {
    await logErr("Daily reminder job failed:", e);
    return NextResponse.json({ error: "Job failed." }, { status: 500 });
  }
}
