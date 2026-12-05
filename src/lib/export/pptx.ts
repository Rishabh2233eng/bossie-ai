import PptxGenJS from "pptxgenjs";
import type { Slide } from "@/lib/toolkit/toolkit";

export async function buildDeckPptx(title: string, slides: Slide[], brand: string): Promise<Uint8Array> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.title = title;
  slides.forEach((s, i) => {
    const sl = pptx.addSlide();
    sl.background = { color: "FFFFFF" };
    sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 1.1, fill: { color: "0B1B3A" } });
    sl.addText(s.title, { x: 0.5, y: 0.15, w: 9, h: 0.8, fontSize: i === 0 ? 30 : 26, bold: true, color: "FFFFFF", fontFace: "Calibri" });
    const items = s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } }));
    sl.addText(items, { x: 0.6, y: 1.4, w: 8.8, h: 3.6, fontSize: 18, color: "1F2937", valign: "top", fontFace: "Calibri" });
    sl.addText("AI-generated draft. Estimates, not guarantees. " + brand + "   " + (i + 1) + "/" + slides.length, {
      x: 0.5, y: 5.2, w: 9, h: 0.3, fontSize: 10, color: "64748B",
    });
  });
  const out = await pptx.write({ outputType: "nodebuffer" });
  return new Uint8Array(out as unknown as ArrayBuffer);
}
