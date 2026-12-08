import { describe, it, expect } from "vitest";
import { cleanSearch, pageRange, formatErrArgs, envStatus } from "./helpers";
import { parsePlanForm, parseFaqForm, parseAboutForm } from "../validation/admin";

function form(o: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.set(k, v);
  return fd;
}

describe("cleanSearch", () => {
  it("removes characters that could break the filter", () => {
    const r = cleanSearch("  Asha<script>,()%* @x.com ");
    expect(/[,()%*<>]/.test(r)).toBe(false);
    expect(r).toContain("@x.com");
    expect(cleanSearch(5)).toBe("");
    expect(cleanSearch("a".repeat(100)).length).toBe(60);
  });
});

describe("pageRange", () => {
  it("handles good and bad page numbers", () => {
    expect(pageRange("3", 25)).toEqual({ page: 3, from: 50, to: 74 });
    expect(pageRange("abc", 25).page).toBe(1);
    expect(pageRange("-4", 25).page).toBe(1);
    expect(pageRange("0", 25).page).toBe(1);
    expect(pageRange(undefined, 25).from).toBe(0);
    expect(pageRange("99999", 25).page).toBe(1000);
  });
});

describe("formatErrArgs", () => {
  it("keeps Error text, redacts keys and drops other arguments", () => {
    const r = formatErrArgs("AI request failed:", [new Error("bad key gsk_abc123 and rzp_test_XYZ"), "user business text"]);
    expect(r.message).toBe("AI request failed");
    expect(r.detail).toBe("bad key [redacted] and [redacted]");
    expect(formatErrArgs("x", ["only a string"]).detail).toBeNull();
    expect(formatErrArgs("m".repeat(500), []).message.length).toBe(200);
  });
});

describe("envStatus", () => {
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anonsecret",
    SUPABASE_SERVICE_ROLE_KEY: "servicesecret", LLM_BASE_URL: "https://api.example.com", LLM_API_KEY: "llmsecret",
    LLM_MODEL: "model-x", RAZORPAY_KEY_ID: "rzp_test_abc", RAZORPAY_KEY_SECRET: "rzpsecret", RAZORPAY_WEBHOOK_SECRET: "whsecret",
  };
  it("never leaks secret values", () => {
    const json = JSON.stringify(envStatus(env));
    for (const s of ["anonsecret", "servicesecret", "llmsecret", "rzpsecret", "whsecret", "rzp_test_abc"]) expect(json).not.toContain(s);
    expect(json).toContain("Test mode");
    expect(json).toContain("model-x");
  });
  it("flags what is missing", () => {
    expect(envStatus(env).filter((c) => !c.ok).length).toBe(2);
    expect(envStatus({}).every((c) => !c.ok)).toBe(true);
    expect(envStatus({ ...env, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }).find((c) => c.label === "Public site URL")!.ok).toBe(false);
  });
});

describe("parsePlanForm", () => {
  const base = { name: "Starter", tagline: "t", price_inr: "499", max_ideas: "1", ai_messages_per_day: "100", reports_per_day: "3", active: "on", feature_list: "A\nB\n\n" };
  it("accepts valid input", () => {
    const r = parsePlanForm(form(base), "starter");
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.feature_list).toEqual(["A", "B"]);
  });
  it("rejects bad numbers", () => {
    for (const [k, v] of [["price_inr", "-1"], ["price_inr", "abc"], ["price_inr", "4.5"], ["ai_messages_per_day", "0"], ["max_ideas", ""], ["reports_per_day", "999"]]) {
      expect(parsePlanForm(form({ ...base, [k]: v }), "starter").success).toBe(false);
    }
  });
  it("protects the free plan and paid prices", () => {
    expect(parsePlanForm(form({ ...base, price_inr: "10" }), "free").success).toBe(false);
    const inactive = { ...base, price_inr: "0" } as Record<string, string>;
    delete inactive.active;
    expect(parsePlanForm(form(inactive), "free").success).toBe(false);
    expect(parsePlanForm(form({ ...base, price_inr: "0" }), "free").success).toBe(true);
    expect(parsePlanForm(form({ ...base, price_inr: "0" }), "starter").success).toBe(false);
  });
  it("limits feature lines", () => {
    expect(parsePlanForm(form({ ...base, feature_list: Array.from({ length: 11 }, (_, i) => "f" + i).join("\n") }), "starter").success).toBe(false);
    expect(parsePlanForm(form({ ...base, feature_list: "x".repeat(121) }), "starter").success).toBe(false);
  });
});

describe("parseFaqForm", () => {
  it("skips blank rows and trims", () => {
    const r = parseFaqForm(form({ q0: " Q? ", a0: " A. ", q1: "", a1: "" }));
    expect(r).toEqual({ ok: true, items: [{ q: "Q?", a: "A." }] });
  });
  it("rejects half-filled, too long and empty", () => {
    expect(parseFaqForm(form({ q0: "Q?", a0: "" })).ok).toBe(false);
    expect(parseFaqForm(form({ q0: "", a0: "A" })).ok).toBe(false);
    expect(parseFaqForm(form({ q0: "q".repeat(201), a0: "A" })).ok).toBe(false);
    expect(parseFaqForm(form({ q0: "Q", a0: "a".repeat(1001) })).ok).toBe(false);
    expect(parseFaqForm(new FormData()).ok).toBe(false);
  });
});

describe("parseAboutForm", () => {
  it("splits paragraphs on blank lines", () => {
    const r = parseAboutForm(form({ about: "One.\n\nTwo.\n\n\nThree." }));
    expect(r).toEqual({ ok: true, paragraphs: ["One.", "Two.", "Three."] });
  });
  it("rejects empty, too many and too long", () => {
    expect(parseAboutForm(form({ about: "  " })).ok).toBe(false);
    expect(parseAboutForm(form({ about: Array.from({ length: 9 }, () => "p").join("\n\n") })).ok).toBe(false);
    expect(parseAboutForm(form({ about: "p".repeat(801) })).ok).toBe(false);
  });
});
