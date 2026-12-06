import { describe, it, expect } from "vitest";
import {
  evaluateMatch, filterSources, sortEvaluated, verificationAge, safeHttpUrl, type FundingSource, type MatchProfile,
} from "./matching";

const src = (o: Partial<FundingSource> = {}): FundingSource => ({
  id: "1", organization: "Org", name: "Scheme", funding_type: "grant", industries: [], stages: [], states: [],
  eligibility: "x", geographic_notes: null, min_amount_inr: null, max_amount_inr: null, deadline: null,
  website_url: "https://a.org", application_url: null, source_name: "Official", source_url: "https://a.org/p",
  last_verified_at: "2026-12-01T00:00:00Z", status: "verified", ...o,
});
const prof: MatchProfile = { state: "Delhi", industry: "Technology and software", stage: "idea", capitalNeeded: 500000 };
const TODAY = "2026-12-06";

describe("evaluateMatch", () => {
  it("matches an unrestricted listing", () => {
    const r = evaluateMatch(src(), prof, TODAY);
    expect(r.verdict).toBe("match");
    expect(r.passes).toBe(3);
  });
  it("fails on stage, industry and state mismatches with reasons", () => {
    expect(evaluateMatch(src({ stages: ["scaling"] }), prof, TODAY).verdict).toBe("no_match");
    expect(evaluateMatch(src({ industries: ["Agriculture"] }), prof, TODAY).verdict).toBe("no_match");
    const r = evaluateMatch(src({ states: ["Kerala"] }), prof, TODAY);
    expect(r.verdict).toBe("no_match");
    expect(r.reasons.find((x) => x.criterion === "location")?.result).toBe("fail");
  });
  it("passes when the profile value is included (case-insensitive)", () => {
    expect(evaluateMatch(src({ states: ["delhi", "Kerala"], stages: ["idea"] }), prof, TODAY).verdict).toBe("match");
  });
  it("is only possible when profile details are missing", () => {
    const empty: MatchProfile = { state: null, industry: null, stage: null, capitalNeeded: null };
    expect(evaluateMatch(src({ states: ["Kerala"] }), empty, TODAY).verdict).toBe("possible");
    expect(evaluateMatch(src(), empty, TODAY).verdict).toBe("match");
  });
  it("uses the amount only to rule a listing out", () => {
    expect(evaluateMatch(src({ max_amount_inr: 100000 }), prof, TODAY).verdict).toBe("no_match");
    expect(evaluateMatch(src({ min_amount_inr: 900000 }), prof, TODAY).verdict).toBe("no_match");
    const ok = evaluateMatch(src({ min_amount_inr: 100000, max_amount_inr: 1000000 }), prof, TODAY);
    expect(ok.verdict).toBe("match");
    expect(ok.passes).toBe(4);
    expect(evaluateMatch(src({ max_amount_inr: 100000 }), { ...prof, capitalNeeded: null }, TODAY).verdict).toBe("match");
  });
  it("marks passed deadlines as closed", () => {
    expect(evaluateMatch(src({ deadline: "2026-01-01" }), prof, TODAY).verdict).toBe("closed");
    expect(evaluateMatch(src({ deadline: "2026-12-06" }), prof, TODAY).verdict).toBe("match");
    expect(evaluateMatch(src({ deadline: "2027-01-01" }), prof, TODAY).verdict).toBe("match");
  });
});

describe("filterSources", () => {
  const a = src({ id: "a", funding_type: "grant", states: ["Delhi"], max_amount_inr: 100000 });
  const b = src({ id: "b", funding_type: "vc", states: [] });
  const c = src({ id: "c", funding_type: "grant", states: ["Kerala"], deadline: "2026-01-01" });
  const ids = (l: FundingSource[]) => l.map((x) => x.id);
  it("filters by type and keeps pan-India listings for any state", () => {
    expect(ids(filterSources([a, b, c], { type: "vc" }, TODAY))).toEqual(["b"]);
    expect(ids(filterSources([a, b, c], { state: "Delhi" }, TODAY))).toEqual(["a", "b"]);
  });
  it("excludes listings whose published range cannot fit the capital", () => {
    expect(ids(filterSources([a, b], { capital: 500000 }, TODAY))).toEqual(["b"]);
  });
  it("hides closed listings unless asked", () => {
    expect(ids(filterSources([a, b, c], {}, TODAY))).toEqual(["a", "b"]);
    expect(ids(filterSources([a, b, c], { showClosed: true }, TODAY))).toEqual(["a", "b", "c"]);
  });
});

describe("sortEvaluated", () => {
  it("orders match, possible, no match, closed", () => {
    const mk = (id: string, verdict: "match" | "possible" | "no_match" | "closed") => ({ s: src({ id }), m: { verdict, reasons: [], passes: 1 } });
    expect(sortEvaluated([mk("d", "closed"), mk("c", "no_match"), mk("b", "possible"), mk("a", "match")]).map((x) => x.s.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("verificationAge", () => {
  it("flags old or missing verification", () => {
    const now = new Date("2026-12-06T00:00:00Z");
    expect(verificationAge("2026-12-01T00:00:00Z", now).stale).toBe(false);
    expect(verificationAge("2025-01-01T00:00:00Z", now).stale).toBe(true);
    expect(verificationAge(null, now).stale).toBe(true);
  });
});

describe("safeHttpUrl", () => {
  it("allows only web links", () => {
    expect(safeHttpUrl("https://example.org/a")).toBe("https://example.org/a");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("not a url")).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
  });
});
