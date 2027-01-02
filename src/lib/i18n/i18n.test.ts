import { describe, it, expect } from "vitest";
import { en } from "./en";
import { hi } from "./hi";
import { translate, navKey, isLocale } from "./index";

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

describe("dictionaries", () => {
  it("have exactly the same keys", () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort());
  });
  it("have no empty values and the same placeholders", () => {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      expect(hi[k].trim().length, k).toBeGreaterThan(0);
      expect(vars(hi[k]), k).toBe(vars(en[k]));
    }
  });
  it("use Devanagari for Hindi body text", () => {
    expect(/[\u0900-\u097F]/.test(hi.hero_sub)).toBe(true);
    expect(/[\u0900-\u097F]/.test(hi.rq_i1)).toBe(true);
  });
});

describe("translate", () => {
  it("translates, interpolates and falls back", () => {
    expect(translate("hi", "ui_login")).toBe(hi.ui_login);
    expect(translate("en", "rd_question", { n: 2, total: 12 })).toBe("Question 2 of 12");
    expect(translate("hi", "rd_question", { n: 2, total: 12 })).toBe("प्रश्न 2 / 12");
    expect(translate("hi", "unknown_key", undefined, "Fallback")).toBe("Fallback");
    expect(translate("hi", "unknown_key")).toBe("unknown_key");
    expect(translate("en", "cp_new_h", { brand: "X" })).toBe("With X");
    expect(translate("en", "rd_question", { n: 1 })).toContain("{total}");
  });
  it("builds navigation keys and validates locales", () => {
    expect(navKey("Funding and investors")).toBe("nav_funding_and_investors");
    expect(navKey("Privacy")).toBe("nav_privacy");
    expect(translate("hi", navKey("Privacy and data"))).toBe(hi.nav_privacy_and_data);
    expect(isLocale("hi")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
