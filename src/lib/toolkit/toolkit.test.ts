import { describe, it, expect } from "vitest";
import {
  SPECS, PLAN_SECTIONS, DECK_SLIDES, normalizePart, normalizeAll, normalizeDeckSlides, assembleDeck, digest, type Kind,
} from "./toolkit";
import { figuresFromInputs } from "./figures";
import { pdfSafe } from "../export/safe";

describe("specs", () => {
  it("cover each key exactly once", () => {
    const count = (k: Kind) => SPECS[k].parts.flatMap((p) => p.keys);
    expect(count("plan").sort()).toEqual(PLAN_SECTIONS.map((s) => s.key as string).sort());
    expect(count("deck").sort()).toEqual(DECK_SLIDES.map((s) => s.key as string).sort());
    expect(count("marketing").length).toBe(6);
    expect(new Set(count("marketing")).size).toBe(6);
    expect(count("names")).toEqual(["names"]);
    expect(count("branding").length).toBe(5);
  });
});

describe("plan sections", () => {
  const keys = ["executive_summary"];
  it("accepts strings, arrays and objects", () => {
    expect(normalizePart("plan", { executive_summary: "A.\n\nB." }, keys).executive_summary).toEqual({ paragraphs: ["A.", "B."] });
    expect(normalizePart("plan", { executive_summary: ["A", "B"] }, keys).executive_summary).toEqual({ paragraphs: ["A", "B"] });
    expect(normalizePart("plan", { executive_summary: { paragraphs: ["A"] } }, keys).executive_summary).toEqual({ paragraphs: ["A"] });
  });
  it("rejects empty or missing", () => {
    expect(() => normalizePart("plan", { executive_summary: "  " }, keys)).toThrow();
    expect(() => normalizePart("plan", {}, keys)).toThrow();
  });
});

describe("deck", () => {
  it("falls back to the default title and needs bullets", () => {
    const r = normalizePart("deck", { problem: { bullets: ["x"] } }, ["problem"]) as { problem: { title: string } };
    expect(r.problem.title).toBe("Problem");
    expect(() => normalizePart("deck", { problem: { title: "P", bullets: [] } }, ["problem"])).toThrow();
  });
  it("validates edited slides", () => {
    const ok = DECK_SLIDES.map((d) => ({ key: d.key, title: d.title, bullets: ["a"] }));
    expect(normalizeDeckSlides(ok).length).toBe(12);
    expect(() => normalizeDeckSlides(ok.slice(1))).toThrow();
    expect(() => normalizeDeckSlides(ok.map((s, i) => (i === 3 ? { ...s, bullets: [] } : s)))).toThrow();
    expect(() => normalizeDeckSlides(ok.map((s, i) => (i === 2 ? { ...s, title: " " } : s)))).toThrow();
  });
  it("assembles slides in order", () => {
    const flat: Record<string, unknown> = {};
    for (const d of DECK_SLIDES) flat[d.key] = { title: d.title, bullets: ["x"] };
    expect(assembleDeck(flat).map((s) => s.key)).toEqual(DECK_SLIDES.map((d) => d.key));
  });
});

describe("names", () => {
  const mk = (n: string, domains: string[]) => ({ name: n, meaning: "m", positioning: "p", domains });
  it("cleans domains and needs at least 3 names", () => {
    const r = normalizePart("names", { names: [mk("A", ["Foo.in", "bad domain", "https://www.bar.com/x"]), mk("B", []), mk("C", [])] }, ["names"]) as { names: { domains: string[] }[] };
    expect(r.names[0].domains).toEqual(["foo.in", "bar.com"]);
    expect(() => normalizePart("names", { names: [mk("A", []), mk("B", [])] }, ["names"])).toThrow();
  });
});

describe("branding", () => {
  const typo = { heading: "Poppins", body: "Inter", rationale: "r" };
  it("drops invalid hex and needs 2 valid colours", () => {
    const good = [{ name: "Navy", hex: "#0b1b3a", usage: "u" }, { name: "Blue", hex: "#2563eb", usage: "u" }, { name: "Bad", hex: "blue", usage: "u" }];
    const r = normalizePart("branding", { colors: good }, ["colors"]) as { colors: { hex: string }[] };
    expect(r.colors.map((c) => c.hex)).toEqual(["#0B1B3A", "#2563EB"]);
    expect(() => normalizePart("branding", { colors: [good[0], good[2]] }, ["colors"])).toThrow();
  });
  it("needs fonts and taglines", () => {
    expect(() => normalizePart("branding", { typography: { heading: "X" } }, ["typography"])).toThrow();
    expect(normalizePart("branding", { typography: typo }, ["typography"]).typography).toEqual(typo);
    expect(() => normalizePart("branding", { taglines: [] }, ["taglines"])).toThrow();
  });
});

describe("marketing and normalizeAll", () => {
  it("requires a website headline", () => {
    expect(() => normalizePart("marketing", { website_copy: { subheadline: "s" } }, ["website_copy"])).toThrow();
    expect(() => normalizePart("marketing", { email_campaign: [{ subject: "s" }] }, ["email_campaign"])).toThrow();
  });
  it("throws when any part is missing", () => {
    expect(() => normalizeAll("marketing", { social_posts: [{ platform: "X", text: "t" }] })).toThrow();
  });
});

describe("digest", () => {
  it("shortens text and ignores other kinds of keys", () => {
    const d = digest("plan", { executive_summary: { paragraphs: ["a".repeat(500)] }, other: "x" });
    expect(Object.keys(d)).toEqual(["executive_summary"]);
    expect(d.executive_summary.length).toBe(200);
  });
});

describe("figuresFromInputs", () => {
  it("returns null without price and customers", () => {
    expect(figuresFromInputs({})).toBeNull();
    expect(figuresFromInputs({ pricePerUnit: 100 })).toBeNull();
  });
  it("computes figures from the saved model", () => {
    const f = figuresFromInputs({ startingCapital: 100000, pricePerUnit: 200, variableCostPerUnit: 80, monthlyCustomers: 100, ordersPerCustomer: 4, fixedExpenses: 30000 });
    expect(f).not.toBeNull();
    expect(f!.find((x) => x.label.startsWith("Month 1 revenue"))!.value).toContain("80,000");
    expect(f!.find((x) => x.label.startsWith("Month 1 operating profit"))!.value).toContain("18,000");
  });
});

describe("pdfSafe", () => {
  it("converts the rupee sign and removes unsupported characters", () => {
    const out = pdfSafe("₹1,499 \u201Chi\u201D \u2013 ok \u{1F600}");
    expect(out).toContain("Rs. 1,499");
    expect(out).toContain('"hi"');
    expect(/^[\n\x20-\x7E\xA1-\xFF]*$/.test(out)).toBe(true);
  });
});
