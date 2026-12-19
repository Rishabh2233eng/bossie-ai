import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

// For uptime monitors. Reveals nothing about settings or secrets.
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ ok: false, db: "not_configured" }, { status: 503, headers });
  const t0 = Date.now();
  try {
    const { error } = await createClient(url, key, { auth: { persistSession: false } })
      .from("plans").select("code", { count: "exact", head: true });
    if (error) return NextResponse.json({ ok: false, db: "error" }, { status: 503, headers });
    return NextResponse.json({ ok: true, db: "ok", ms: Date.now() - t0 }, { headers });
  } catch {
    return NextResponse.json({ ok: false, db: "unreachable" }, { status: 503, headers });
  }
}
