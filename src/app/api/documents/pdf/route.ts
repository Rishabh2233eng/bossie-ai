import { logErr } from "@/lib/errors";
import { NextResponse, type NextRequest } from "next/server";
import { loadDocument } from "@/lib/export/load";
import { buildDocPdf, buildDeckPdf } from "@/lib/export/pdf";
import { blocksFor, deckForExport, kindTitle } from "@/lib/export/blocks";
import type { DeckContent } from "@/lib/toolkit/toolkit";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const r = await loadDocument(sp.get("type"), sp.get("id"));
  if (r.status !== 200) return NextResponse.json({ error: r.error }, { status: r.status });
  const brand = process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI";
  try {
    const bytes =
      r.kind === "deck"
        ? await buildDeckPdf(r.ideaTitle, deckForExport(r.content as DeckContent), brand)
        : await buildDocPdf(
            kindTitle(r.kind) + ": " + r.ideaTitle,
            "Version " + r.version + ". AI-generated draft for review. Verify all suggestions before relying on them.",
            blocksFor(r.kind, r.content),
            brand
          );
    return new Response(bytes as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="' + r.kind + "-v" + r.version + '.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    await logErr("PDF export failed:", e);
    return NextResponse.json({ error: "Could not build the PDF." }, { status: 500 });
  }
}
