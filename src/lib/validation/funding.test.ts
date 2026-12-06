import { describe, it, expect } from "vitest";
import { parseFundingForm } from "./funding";

function form(o: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) {
    if (Array.isArray(v)) v.forEach((x) => fd.append(k, x));
    else fd.set(k, v);
  }
  return fd;
}
const base = { organization: "Org", name: "Scheme", funding_type: "grant", eligibility: "Must be registered.", website_url: "https://example.org" };

describe("parseFundingForm", () => {
  it("accepts a draft with the basics", () => {
    const r = parseFundingForm(form(base));
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.min_amount_inr).toBeNull();
      expect(r.data.verify).toBe(false);
    }
  });
  it("requires source details and confirmation to verify", () => {
    expect(parseFundingForm(form({ ...base, intent: "verify" })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, intent: "verify", source_name: "Official portal", source_url: "https://example.org/p" })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, intent: "verify", source_name: "Official portal", source_url: "https://example.org/p", confirm: "on" })).success).toBe(true);
  });
  it("rejects bad amounts, links, dates, states and empty names", () => {
    expect(parseFundingForm(form({ ...base, min_amount_inr: "500", max_amount_inr: "100" })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, min_amount_inr: "abc" })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, website_url: "javascript:alert(1)" })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, deadline: "2026-02-31" })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, states: ["Atlantis"] })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, organization: "  " })).success).toBe(false);
    expect(parseFundingForm(form({ ...base, funding_type: "lottery" })).success).toBe(false);
  });
  it("accepts known restrictions", () => {
    expect(parseFundingForm(form({ ...base, states: ["Delhi"], stages: ["idea"], industries: ["Agriculture"], deadline: "2027-03-31" })).success).toBe(true);
  });
});
