import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AddTaskButton } from "@/components/tasks/add-task-button";
import { answeredCount, CATEGORIES, type Answers } from "@/lib/ai/interview";
import type { Report } from "@/lib/ai/report";
import { EMPTY_INPUTS, project, type Inputs } from "@/lib/finance/calculations";
import { computeMilestones, completionPercent, recommendNext, sortTasks } from "@/lib/dashboard/progress";
import { formatDue, isOverdue, todayIST } from "@/lib/dates";
import { formatINR, cn } from "@/lib/utils";
import { TodayPanel } from "@/components/dashboard/today-panel";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Dashboard" };

const ratingCls = { low: "bg-red-50 text-red-800", medium: "bg-amber-50 text-amber-900", high: "bg-green-50 text-green-800" };

function Item({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
      {note && <dd className="text-[11px] text-muted-foreground">{note}</dd>}
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const wanted = typeof sp.idea === "string" ? sp.idea : null;
  const { supabase, profile } = await requireUser();

  const { data: ideasData } = await supabase
    .from("business_ideas").select("id,title,description").neq("status", "archived").order("created_at", { ascending: false });
  const ideas = ideasData ?? [];
  const idea = ideas.find((i) => i.id === wanted) ?? ideas[0] ?? null;
  const name = profile?.full_name ?? "founder";

  if (!idea) {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl bg-linear-to-br from-hero-start via-hero-mid to-hero-end p-6 text-white shadow-sm"><p className="text-sm text-white/75">Your startup, at a glance</p><h1 className="text-2xl font-bold">Welcome, {name}</h1></div>
        <Card>
          <CardHeader><CardTitle>Get started</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">You have no business ideas yet. Add one and the AI interview begins.</p>
            <Button asChild variant="accent"><Link href="/dashboard/ideas">Add your first idea</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [ivRes, anRes, fmRes, tkRes] = await Promise.all([
    supabase.from("interviews").select("answers,status").eq("idea_id", idea.id).maybeSingle(),
    supabase.from("business_analyses").select("report,preliminary,created_at,version")
      .eq("idea_id", idea.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("financial_models").select("inputs").eq("idea_id", idea.id).maybeSingle(),
    supabase.from("startup_tasks").select("id,title,status,due_date,completed_at").eq("idea_id", idea.id).limit(500),
  ]);

  const answers = (ivRes.data?.answers ?? {}) as Answers;
  const topics = answeredCount(answers);
  const tasks = tkRes.data ?? [];
  const today = todayIST();
  const overdue = tasks.filter((t) => isOverdue(t.due_date, t.status, today)).length;
  const pending = sortTasks(tasks).filter((t) => t.status !== "done");
  const report = (anRes.data?.report ?? null) as Report | null;
  const inputs = fmRes.data ? ({ ...EMPTY_INPUTS, ...(fmRes.data.inputs as Partial<Inputs>) } as Inputs) : null;
  const fin = inputs ? project(inputs, "realistic") : null;

  const state = {
    hasIdea: true,
    topicsCovered: topics,
    interviewCompleted: ivRes.data?.status === "completed",
    hasAnalysis: Boolean(anRes.data),
    hasFinancialModel: Boolean(fmRes.data),
    tasksTotal: tasks.length,
    tasksDone: tasks.filter((t) => t.status === "done").length,
    overdue,
    nextTaskTitle: pending[0]?.title ?? null,
  };
  const milestones = computeMilestones(state);
  const percent = completionPercent(milestones);
  const next = recommendNext(state);
  const q = "?idea=" + idea.id;
  const rating = report?.feasibility_rating ?? null;
  const nextSteps = report?.sections?.next_steps?.points?.slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <div className="rounded-2xl bg-linear-to-br from-hero-start via-hero-mid to-hero-end p-6 text-white shadow-sm"><p className="text-sm text-white/75">Your startup, at a glance</p><h1 className="text-2xl font-bold">Welcome, {name}</h1></div>
        {ideas.length > 1 && (
          <p className="mt-1 text-sm text-muted-foreground">
            Showing: {idea.title}. Switch:{" "}
            {ideas.filter((i) => i.id !== idea.id).map((i) => (
              <Link key={i.id} href={"/dashboard?idea=" + i.id} className="mr-2 text-accent hover:underline">{i.title}</Link>
            ))}
          </p>
        )}
      </div>

      <TodayPanel title={next.title} body={next.body} href={next.path + q} cta={next.cta} overdue={overdue} dueToday={pending.filter((t) => t.due_date === today).length} percent={percent} />

      {tkRes.error && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Tasks could not be loaded. Run the Module 6 database migration to enable them.
        </p>
      )}

      <Card>
        <CardHeader><CardTitle>{idea.title}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="line-clamp-3 text-sm text-muted-foreground">{idea.description}</p>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium">Startup completion</span><span>{percent}%</span>
            </div>
            <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-accent" style={{ width: percent + "%" }} /></div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {milestones.filter((m) => m.done).length} of {milestones.length} milestones. This only counts steps that exist in the app today, and more are added as new tools launch.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-accent">
        <CardHeader><CardTitle>Recommended next action</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="font-medium">{next.title}</p>
          <p className="text-sm text-muted-foreground">{next.body}</p>
          <Button asChild variant="accent"><Link href={next.path + q}>{next.cta}</Link></Button>
          <p className="text-[11px] text-muted-foreground">Chosen by simple rules from your progress, not by AI.</p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Milestones</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {milestones.map((m) => (
                <li key={m.key} className="flex items-center gap-2">
                  <span aria-hidden className={cn("flex h-5 w-5 items-center justify-center rounded-full border text-[11px]", m.done ? "border-accent bg-accent text-white" : "border-border")}>
                    {m.done ? "✓" : ""}
                  </span>
                  <Link href={m.path + q} className={cn("hover:underline", m.done ? "text-muted-foreground" : "text-foreground")}>{m.label}</Link>
                  <span className="sr-only">{m.done ? "(done)" : "(not done)"}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Business readiness</CardTitle></CardHeader>
          <CardContent>
            <dl className="space-y-3">
              <Item label="Interview coverage" value={topics + " of " + CATEGORIES.length + " topics"} note="From your saved interview answers" />
              <div>
                <dt className="text-xs text-muted-foreground">Feasibility rating</dt>
                <dd className="text-sm font-medium">
                  {rating ? (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", ratingCls[rating])}>{rating}</span>
                  ) : "Not analysed yet"}
                </dd>
                {rating && <dd className="text-[11px] text-muted-foreground">AI estimate from your latest analysis. Not a verified assessment.</dd>}
              </div>
              <Item
                label="Funding gap (realistic scenario)"
                value={fin ? formatINR(fin.summary.fundingGap) : "No financial model yet"}
                note={fin ? "Estimate from your saved assumptions" : undefined}
              />
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Tasks</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {pending.length === 0 ? (
            <p className="text-muted-foreground">
              {tasks.length === 0 ? "You have no tasks yet." : "No open tasks. Nice work."}
            </p>
          ) : (
            <ul className="space-y-2">
              {pending.slice(0, 5).map((t) => {
                const od = isOverdue(t.due_date, t.status, today);
                return (
                  <li key={t.id} className="flex justify-between gap-3">
                    <span>{t.title}</span>
                    {t.due_date && <span className={cn("shrink-0 text-xs", od ? "font-medium text-red-700" : "text-muted-foreground")}>{od ? "Overdue: " : ""}{formatDue(t.due_date)}</span>}
                  </li>
                );
              })}
            </ul>
          )}
          <Button asChild variant="outline" size="sm"><Link href={"/dashboard/action-plan" + q}>Manage tasks</Link></Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Financial overview</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {fin ? (
            <>
              <dl className="grid gap-3 sm:grid-cols-4">
                <Item label="Monthly operating expenses" value={formatINR(fin.summary.monthlyOpex)} />
                <Item label="Month 1 revenue" value={formatINR(fin.months[0].revenue)} />
                <Item label="First profitable month" value={fin.summary.breakEvenMonth ? "Month " + fin.summary.breakEvenMonth : "Not within 12 months"} />
                <Item label="Funding gap" value={formatINR(fin.summary.fundingGap)} />
              </dl>
              <p className="text-[11px] text-muted-foreground">Estimates from your saved assumptions (realistic scenario). Not a forecast or a promise.</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No financial model saved yet.</p>
          )}
          <Button asChild variant="outline" size="sm"><Link href={"/dashboard/financial-planning" + q}>{fin ? "Open financial planning" : "Build your model"}</Link></Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>AI recommendations</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {nextSteps.length === 0 ? (
            <p className="text-muted-foreground">Generate your business analysis to get recommended next steps.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">Next steps from your latest analysis (AI estimates, so check them before acting).</p>
              <ul className="space-y-3">
                {nextSteps.map((p, i) => (
                  <li key={i}>{p.text}<AddTaskButton ideaId={idea.id} text={p.text} /></li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Funding opportunities</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Browse verified Indian funding listings on the <Link href="/dashboard/funding" className="text-accent hover:underline">Funding page</Link>. Listings come only from admin-verified official sources.
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Business documents</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Your generated business plans, pitch decks and brand files are saved in the <Link href="/dashboard/documents" className="text-accent hover:underline">Documents library</Link>.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
