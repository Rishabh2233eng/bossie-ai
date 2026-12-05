import { describe, it, expect } from "vitest";
import { SECTIONS, BATCHES, normalizeBatch, normalizeLabel } from "./report";

describe("batches", () => {
  it("cover all 18 sections exactly once", () => {
    const keys = BATCHES.flatMap((b) => b.keys);
    expect(keys.length).toBe(18);
    expect(new Set(keys).size).toBe(18);
    expect(SECTIONS.map((s) => s.key).sort()).toEqual([...keys].sort());
  });
});

describe("normalizeLabel", () => {
  it("never accepts verified from the AI", () => {
    expect(normalizeLabel("verified")).toBe("ai_estimate");
    expect(normalizeLabel("fact")).toBe("ai_estimate");
    expect(normalizeLabel(undefined)).toBe("ai_estimate");
    expect(normalizeLabel("assumption")).toBe("assumption");
    expect(normalizeLabel("user_provided")).toBe("user_provided");
  });
});

describe("normalizeBatch", () => {
  const raw = {
    sections: {
      usp: { summary: " Fresh and fast ", points: [{ text: "Home style", label: "verified" }, { text: "  ", label: "assumption" }] },
      extra: { summary: "ignored", points: [] },
    },
    competitors: [{ name: "Local kitchens", type: "weird", strengths: ["a", "b"] }, { name: "  " }],
    feasibility_rating: "HIGH",
  };
  it("keeps only requested keys, trims, downgrades labels, drops blanks", () => {
    const r = normalizeBatch(raw, ["usp"]);
    expect(Object.keys(r.sections)).toEqual(["usp"]);
    expect(r.sections.usp.summary).toBe("Fresh and fast");
    expect(r.sections.usp.points).toEqual([{ text: "Home style", label: "ai_estimate" }]);
    expect(r.competitors.length).toBe(1);
    expect(r.competitors[0].type).toBe("direct");
    expect(r.competitors[0].strengths).toBe("a; b");
    expect(r.feasibility_rating).toBe("high");
  });
  it("throws when a requested section is missing or empty", () => {
    expect(() => normalizeBatch(raw, ["pricing"])).toThrow();
    expect(() => normalizeBatch({ sections: { pricing: { summary: "", points: [] } } }, ["pricing"])).toThrow();
  });
  it("throws on a wrong shape", () => {
    expect(() => normalizeBatch({ nope: 1 }, ["usp"])).toThrow();
  });
});
