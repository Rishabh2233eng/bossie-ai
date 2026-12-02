import { describe, it, expect } from "vitest";
import { extractJson } from "./json";
import { mergeAnswers, progressOf, answeredCount, turnSchema, CATEGORIES } from "./interview";

describe("extractJson", () => {
  it("parses plain and fenced JSON", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
  });
  it("finds JSON inside surrounding text", () => {
    expect(extractJson('Sure! {"a":3} done')).toEqual({ a: 3 });
  });
  it("throws on garbage", () => {
    expect(() => extractJson("no json here")).toThrow();
  });
});

describe("mergeAnswers", () => {
  it("ignores unknown keys and empty values, trims and truncates", () => {
    const r = mergeAnswers({}, { problem: "  slow  ", hacker: "x", customer: "  ", pricing: "a".repeat(2000) });
    expect(r.problem).toBe("slow");
    expect((r as Record<string, string>).hacker).toBeUndefined();
    expect(r.customer).toBeUndefined();
    expect(r.pricing?.length).toBe(600);
  });
  it("keeps existing answers", () => {
    expect(mergeAnswers({ problem: "old" }, { customer: "new" })).toEqual({ problem: "old", customer: "new" });
  });
});

describe("progress", () => {
  it("counts answered categories", () => {
    expect(answeredCount({ problem: "x", customer: "" })).toBe(1);
    expect(progressOf({})).toBe(0);
    const all = Object.fromEntries(CATEGORIES.map((c) => [c.key, "x"]));
    expect(progressOf(all)).toBe(100);
  });
});

describe("turnSchema", () => {
  it("accepts a minimal turn", () => {
    expect(turnSchema.safeParse({ next_question: "Who is your customer?" }).success).toBe(true);
  });
  it("rejects a turn without a question", () => {
    expect(turnSchema.safeParse({ updates: {} }).success).toBe(false);
  });
});
