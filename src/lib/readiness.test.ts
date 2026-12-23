import { describe, it, expect } from "vitest";
import { QUESTIONS, CATS, score, type Answer } from "./readiness";

const all = (v: Answer) => QUESTIONS.map(() => v);

describe("readiness score", () => {
  it("has 12 questions, three in each area", () => {
    expect(QUESTIONS.length).toBe(12);
    for (const c of Object.keys(CATS)) expect(QUESTIONS.filter((q) => q.cat === c).length).toBe(3);
  });
  it("scores the extremes and treats blanks as not yet", () => {
    expect(score(all(2)).total).toBe(100);
    expect(score(all(0)).total).toBe(0);
    expect(score(all(1)).total).toBe(50);
    expect(score(QUESTIONS.map(() => null)).total).toBe(0);
  });
  it("scores each area on its own", () => {
    const a = all(2);
    a[6] = 0; a[7] = 0; a[8] = 0;
    const s = score(a);
    expect(s.cats.money).toBe(0);
    expect(s.cats.idea).toBe(100);
  });
  it("lists the weakest answers first, at most three", () => {
    const a = all(2);
    a[4] = 0; a[1] = 1; a[9] = 0; a[11] = 1;
    expect(score(a).priorities.map((q) => q.id)).toEqual([QUESTIONS[4].id, QUESTIONS[9].id, QUESTIONS[1].id]);
    expect(score(all(2)).priorities).toEqual([]);
  });
  it("names the level", () => {
    expect(score(all(0)).level).toBe("Just starting");
    expect(score(all(2)).level).toBe("Ready to launch");
  });
});
