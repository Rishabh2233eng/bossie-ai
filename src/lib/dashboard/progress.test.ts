import { describe, it, expect } from "vitest";
import { computeMilestones, completionPercent, recommendNext, sortTasks, type ProgressState } from "./progress";
import { todayIST, isOverdue, formatDue } from "../dates";
import { cleanTaskInput } from "../validation/task";

const base: ProgressState = {
  hasIdea: true, topicsCovered: 0, interviewCompleted: false, hasAnalysis: false,
  hasFinancialModel: false, tasksTotal: 0, tasksDone: 0, overdue: 0, nextTaskTitle: null,
};
const s = (o: Partial<ProgressState>): ProgressState => ({ ...base, ...o });

describe("milestones", () => {
  it("starts with only the idea done", () => {
    const m = computeMilestones(base);
    expect(m.filter((x) => x.done).map((x) => x.key)).toEqual(["idea"]);
    expect(completionPercent(m)).toBe(17);
  });
  it("reaches 100% when everything is done", () => {
    const m = computeMilestones(s({ topicsCovered: 9, interviewCompleted: true, hasAnalysis: true, hasFinancialModel: true, tasksDone: 1, tasksTotal: 1 }));
    expect(completionPercent(m)).toBe(100);
  });
  it("needs 8 topics", () => {
    expect(computeMilestones(s({ topicsCovered: 7 })).find((x) => x.key === "topics")?.done).toBe(false);
    expect(computeMilestones(s({ topicsCovered: 8 })).find((x) => x.key === "topics")?.done).toBe(true);
  });
});

describe("recommendNext", () => {
  const ready = { topicsCovered: 8, hasAnalysis: true, hasFinancialModel: true, interviewCompleted: true };
  it("follows the rule order", () => {
    expect(recommendNext(s({ hasIdea: false })).key).toBe("add-idea");
    expect(recommendNext(base).key).toBe("interview");
    expect(recommendNext(s({ topicsCovered: 8 })).key).toBe("analysis");
    expect(recommendNext(s({ topicsCovered: 8, hasAnalysis: true })).key).toBe("financials");
    expect(recommendNext(s({ ...ready, interviewCompleted: false })).key).toBe("finish-interview");
    expect(recommendNext(s({ ...ready, tasksTotal: 3, overdue: 2 })).key).toBe("overdue");
    expect(recommendNext(s({ ...ready })).key).toBe("first-task");
    expect(recommendNext(s({ ...ready, tasksTotal: 2, nextTaskTitle: "Call suppliers" })).key).toBe("next-task");
    expect(recommendNext(s({ ...ready, tasksTotal: 2, tasksDone: 2 })).key).toBe("all-done");
  });
});

describe("sortTasks", () => {
  it("puts open tasks first by due date (undated last), then done newest first, without mutating", () => {
    const input = [
      { id: "a", status: "done", due_date: null, completed_at: "2026-12-01T00:00:00Z" },
      { id: "b", status: "todo", due_date: null },
      { id: "c", status: "todo", due_date: "2026-12-20" },
      { id: "d", status: "todo", due_date: "2026-12-10" },
      { id: "e", status: "done", due_date: null, completed_at: "2026-12-05T00:00:00Z" },
    ];
    const copy = [...input];
    expect(sortTasks(input).map((t) => t.id)).toEqual(["d", "c", "b", "e", "a"]);
    expect(input).toEqual(copy);
  });
});

describe("dates", () => {
  it("uses the India date, not the UTC date", () => {
    expect(todayIST(new Date("2026-12-05T20:00:00Z"))).toBe("2026-12-06");
    expect(todayIST(new Date("2026-12-05T10:00:00Z"))).toBe("2026-12-05");
  });
  it("flags only open tasks that are past due", () => {
    expect(isOverdue("2026-12-01", "todo", "2026-12-06")).toBe(true);
    expect(isOverdue("2026-12-06", "todo", "2026-12-06")).toBe(false);
    expect(isOverdue("2026-12-01", "done", "2026-12-06")).toBe(false);
    expect(isOverdue(null, "todo", "2026-12-06")).toBe(false);
  });
  it("formats a due date", () => {
    const f = formatDue("2026-12-06");
    expect(f).toContain("2026");
    expect(f).toContain("Dec");
  });
});

describe("cleanTaskInput", () => {
  it("accepts a title with optional fields empty", () => {
    const r = cleanTaskInput({ title: "  Call suppliers ", notes: "", dueDate: "" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.title).toBe("Call suppliers");
      expect(r.data.notes).toBeNull();
      expect(r.data.dueDate).toBeNull();
    }
  });
  it("rejects blank titles, long titles and impossible dates", () => {
    expect(cleanTaskInput({ title: "   " }).success).toBe(false);
    expect(cleanTaskInput({ title: "a".repeat(201) }).success).toBe(false);
    expect(cleanTaskInput({ title: "x", dueDate: "2026-02-31" }).success).toBe(false);
    expect(cleanTaskInput({ title: "x", dueDate: "tomorrow" }).success).toBe(false);
    expect(cleanTaskInput({ title: "x", dueDate: "2026-12-31" }).success).toBe(true);
  });
});
