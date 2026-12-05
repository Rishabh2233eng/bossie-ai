import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { pdfSafe, type Block } from "./safe";
import type { Slide } from "@/lib/toolkit/toolkit";

const NAVY = rgb(11 / 255, 27 / 255, 58 / 255);
const GREY = rgb(0.39, 0.45, 0.55);
const TEXT = rgb(0.12, 0.16, 0.22);

function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of pdfSafe(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let wd = word;
      while (font.widthOfTextAtSize(wd, size) > maxW) {
        let i = wd.length;
        while (i > 1 && font.widthOfTextAtSize(wd.slice(0, i), size) > maxW) i--;
        if (line) { out.push(line); line = ""; }
        out.push(wd.slice(0, i));
        wd = wd.slice(i);
      }
      const test = line ? line + " " + wd : wd;
      if (font.widthOfTextAtSize(test, size) <= maxW) line = test;
      else { if (line) out.push(line); line = wd; }
    }
    out.push(line);
  }
  return out;
}

export async function buildDocPdf(title: string, subtitle: string, blocks: Block[], brand: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 56;
  let page = pdf.addPage([W, H]);
  let y = H - M;

  const draw = (text: string, f: PDFFont, size: number, color: ReturnType<typeof rgb>, indent = 0, gap = 4) => {
    for (const l of wrap(text, f, size, W - 2 * M - indent)) {
      if (y - size * 1.3 < M + 20) { page = pdf.addPage([W, H]); y = H - M; }
      page.drawText(l, { x: M + indent, y: y - size, size, font: f, color });
      y -= size * 1.35;
    }
    y -= gap;
  };

  draw(title, bold, 20, NAVY, 0, 2);
  draw(subtitle, font, 9.5, GREY, 0, 10);
  for (const b of blocks) {
    if (b.t === "h2") { y -= 6; draw(b.text, bold, 13, NAVY, 0, 4); }
    else if (b.t === "p") draw(b.text, font, 10.5, TEXT, 0, 5);
    else if (b.t === "li") draw("- " + b.text, font, 10.5, TEXT, 10, 3);
    else draw(b.text, font, 8.5, GREY, 0, 4);
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawText(pdfSafe(brand + " - AI-generated draft. Estimates and suggestions are not guarantees. Page " + (i + 1) + " of " + pages.length), {
      x: M, y: 28, size: 8, font, color: GREY,
    });
  });
  return pdf.save();
}

export async function buildDeckPdf(title: string, slides: Slide[], brand: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 841.89, H = 595.28, M = 56;
  slides.forEach((s, idx) => {
    const page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: H - 100, width: W, height: 100, color: NAVY });
    let ty = H - 62;
    for (const l of wrap(s.title, bold, idx === 0 ? 32 : 28, W - 2 * M).slice(0, 2)) {
      page.drawText(l, { x: M, y: ty, size: idx === 0 ? 32 : 28, font: bold, color: rgb(1, 1, 1) });
      ty -= 34;
    }
    let y = H - 150;
    for (const b of s.bullets) {
      for (const [i, l] of wrap(b, font, 17, W - 2 * M - 18).entries()) {
        if (y < 70) break;
        if (i === 0) page.drawText("-", { x: M, y, size: 17, font, color: NAVY });
        page.drawText(l, { x: M + 18, y, size: 17, font, color: TEXT });
        y -= 24;
      }
      y -= 8;
    }
    page.drawText(pdfSafe(title + " - AI-generated draft. Estimates, not guarantees. " + brand + "   " + (idx + 1) + "/" + slides.length), {
      x: M, y: 26, size: 8, font, color: GREY,
    });
  });
  return pdf.save();
}
