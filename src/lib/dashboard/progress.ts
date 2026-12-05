import { MIN_FOR_REPORT } from "@/lib/ai/interview";

export type ProgressState = {
  hasIdea: boolean;
  topicsCovered: number;
  interviewCompleted: boolean;
  hasAnalysis: boolean;
  hasFinancialModel: boolean;
  tasksTotal: number;
  tasksDone: number;
  overdue: number;
  nextTaskTitle: string | null;
};

export type Milestone = { key: string; label: string; done: boolean; path: string };
export type Recommendation = { key: string; title: string; body: string; path: string; cta: string };

// Milestones come from real saved data, not from a separate checklist. Later modules add their own.
export function computeMilestones(s: ProgressState): Milestone[] {
  return [
    { key: "idea", label: "Business idea added", done: s.hasIdea, path: "/dashboard/ideas" },
    { key: "topics", label: "Interview: " + MIN_FOR_REPORT + "+ topics covered", done: s.topicsCovered >= MIN_FOR_REPORT, path: "/dashboard/interview" },
    { key: "interview", label: "Interview completed", done: s.interviewCompleted, path: "/dashboard/interview" },
    { key: "analysis", label: "Business analysis generated", done: s.hasAnalysis, path: "/dashboard/business-analysis" },
    { key: "financials", label: "Financial model saved", done: s.hasFinancialModel, path: "/dashboard/financial-planning" },
    { key: "task", label: "First task completed", done: s.tasksDone >= 1, path: "/dashboard/action-plan" },
  ];
}

export function completionPercent(ms: Milestone[]): number {
  return ms.length ? Math.round((ms.filter((m) => m.done).length / ms.length) * 100) : 0;
}

// Simple fixed rules (not AI): the first one that applies is the recommendation.
export function recommendNext(s: ProgressState): Recommendation {
  if (!s.hasIdea) return { key: "add-idea", title: "Add your business idea", body: "Everything else starts from your idea.", path: "/dashboard/ideas", cta: "Add idea" };
  if (s.topicsCovered < MIN_FOR_REPORT) return { key: "interview", title: "Continue your AI interview", body: "Cover at least " + MIN_FOR_REPORT + " topics so the analysis has enough to work with. You have covered " + s.topicsCovered + ".", path: "/dashboard/interview", cta: "Open interview" };
  if (!s.hasAnalysis) return { key: "analysis", title: "Generate your business analysis", body: "You have given enough information for a first report.", path: "/dashboard/business-analysis", cta: "Generate analysis" };
  if (!s.hasFinancialModel) return { key: "financials", title: "Build your financial model", body: "Turn your assumptions into a 12-month estimate with break-even and funding gap.", path: "/dashboard/financial-planning", cta: "Open financials" };
  if (!s.interviewCompleted) return { key: "finish-interview", title: "Finish your interview", body: "Complete it, then generate a new analysis version for a fuller report.", path: "/dashboard/interview", cta: "Open interview" };
  if (s.overdue > 0) return { key: "overdue", title: "Handle your overdue tasks", body: "You have " + s.overdue + " overdue task(s).", path: "/dashboard/action-plan", cta: "Open action plan" };
  if (s.tasksTotal === 0) return { key: "first-task", title: "Create your first task", body: "Turn the next steps from your analysis into tasks with deadlines.", path: "/dashboard/action-plan", cta: "Open action plan" };
  if (s.nextTaskTitle) return { key: "next-task", title: "Next task: " + s.nextTaskTitle, body: "Keep your plan moving one task at a time.", path: "/dashboard/action-plan", cta: "Open action plan" };
  return { key: "all-done", title: "All tasks are done", body: "Add new tasks, or update your analysis and financial model as you learn more.", path: "/dashboard/action-plan", cta: "Open action plan" };
}

export function sortTasks<T extends { status: string; due_date: string | null; completed_at?: string | null }>(tasks: T[]): T[] {
  const todo = tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      if (a.due_date === b.due_date) return 0;
      if (a.due_date === null) return 1;
      if (b.due_date === null) return -1;
      return a.due_date < b.due_date ? -1 : 1;
    });
  const done = tasks
    .filter((t) => t.status === "done")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  return [...todo, ...done];
}
