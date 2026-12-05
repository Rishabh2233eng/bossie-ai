export type Block = { t: "h2" | "p" | "li" | "small"; text: string };

// Standard PDF fonts only support Latin characters, so other characters are removed.
export function pdfSafe(s: string): string {
  return s
    .replace(/₹/g, "Rs. ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u00B7]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[^\n\x20-\x7E\xA1-\xFF]/g, "");
}
