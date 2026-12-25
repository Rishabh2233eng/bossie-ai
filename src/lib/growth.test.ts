import { describe, it, expect } from "vitest";
import { firstName, dueBuckets, taskReminder, followupReminder } from "./notify/text";
import { parseItemForm } from "./validation/compliance";
import { cleanHistory, cleanQuestion, buildCopilotMessages } from "./copilot";

const form = (o: Record<string, string>) => { const fd = new FormData(); for (const [k, v] of Object.entries(o)) fd.set(k, v); return fd; };

describe("reminders", () => {
  it("cleans first names", () => {
    expect(firstName("  Asha <b> Rao")).toBe("Asha");
    expect(firstName(null)).toBe("there");
    expect(firstName("   ")).toBe("there");
  });
  it("counts due today and overdue only, per user", () => {
    const m = dueBuckets([
      { user_id: "a", due_date: "2026-12-25" }, { user_id: "a", due_date: "2026-12-20" }, { user_id: "a", due_date: "2026-12-30" },
      { user_id: "b", due_date: null }, { user_id: "b", due_date: "2026-12-01" },
    ], "2026-12-25");
    expect(m.get("a")).toEqual({ today: 1, overdue: 1 });
    expect(m.get("b")).toEqual({ today: 0, overdue: 1 });
  });
  it("writes honest emails with an opt-out link", () => {
    const t = taskReminder({ name: "Asha", today: 1, overdue: 2, base: "https://x.in", brand: "Bossie AI" });
    expect(t.subject).toContain("2 overdue tasks");
    expect(t.text).toContain("https://x.in/dashboard/notifications");
    const f = followupReminder({ name: "Asha", count: 1, base: "https://x.in", brand: "Bossie AI" });
    expect(f.subject).toContain("1 investor contact");
    expect(f.text).toContain("Nothing is ever sent automatically");
  });
});

describe("compliance form", () => {
  const base = { title: "GST registration" };
  it("allows a draft with only a title", () => { expect(parseItemForm(form(base)).success).toBe(true); });
  it("needs description, official source and confirmation to verify", () => {
    expect(parseItemForm(form({ ...base, intent: "verify" })).success).toBe(false);
    expect(parseItemForm(form({ ...base, intent: "verify", description: "d", source_url: "https://x.gov.in", confirm: "on" })).success).toBe(true);
    expect(parseItemForm(form({ ...base, intent: "verify", description: "d", source_url: "https://x.gov.in" })).success).toBe(false);
  });
  it("rejects bad links, orders and empty titles", () => {
    expect(parseItemForm(form({ ...base, source_url: "javascript:1" })).success).toBe(false);
    expect(parseItemForm(form({ ...base, sort_order: "abc" })).success).toBe(false);
    expect(parseItemForm(form({ title: " " })).success).toBe(false);
  });
});

describe("copilot helpers", () => {
  it("keeps only valid recent turns", () => {
    const h = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "m" + i }));
    expect(cleanHistory([...h, { role: "system", content: "x" }, null, { role: "user", content: 5 }]).length).toBe(6);
    expect(cleanHistory("nope")).toEqual([]);
    expect(cleanHistory([{ role: "user", content: "a".repeat(3000) }])[0].content.length).toBe(1500);
  });
  it("cleans questions and protects the rules", () => {
    expect(cleanQuestion("  hi \n there ")).toBe("hi there");
    expect(cleanQuestion(5)).toBe("");
    const m = buildCopilotMessages({ idea: { title: "T", description: null }, location: "Delhi", stage: null, answers: {}, analysis: {}, figures: null }, [], "q?");
    expect(m[0].content).toContain("Never invent statistics");
    expect(m[m.length - 1]).toEqual({ role: "user", content: "q?" });
  });
});
