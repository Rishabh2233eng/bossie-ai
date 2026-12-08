import { logErr } from "@/lib/errors";
import { NextResponse, type NextRequest } from "next/server";
import { loadDocument } from "@/lib/export/load";
import { buildDeckPptx } from "@/lib/export/pptx";
import { deckForExport } from "@/lib/export/blocks";
import type { DeckContent } from "@/lib/toolkit/toolkit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const r = await loadDocument("deck", sp.get("id"));
  if (r.status !== 200) return NextResponse.json({ error: r.error }, { status: r.status });
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI";
  try {
    const bytes = await buildDeckPptx(r.ideaTitle, deckForExport(r.content as DeckContent), brand);
    return new Response(bytes as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": 'attachment; filename="pitch-deck-v' + r.version + '.pptx"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    await logErr("PPTX export failed:", e);
    return NextResponse.json({ error: "Could not build the PowerPoint file." }, { status: 500 });
  }
}
