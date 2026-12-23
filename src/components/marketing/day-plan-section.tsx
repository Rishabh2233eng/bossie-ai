import { Section } from "./section";

const steps = [
  { time: "Hours 0 to 2", title: "Talk through your idea", body: "A guided AI interview, by video, voice or text." },
  { time: "Hours 2 to 5", title: "Analysis and numbers", body: "An 18-section report and your first financial model." },
  { time: "Hours 5 to 9", title: "Plan, brand and deck", body: "A business plan, brand identity and pitch deck, ready to edit." },
  { time: "Hours 9 to 14", title: "Find funding and investors", body: "Match programmes, search for investors and draft personal outreach." },
  { time: "Hours 14 to 24", title: "Review and reach out", body: "Check everything, send your first emails and track the replies." },
];

export function DayPlanSection() {
  return (
    <Section id="day-plan" muted eyebrow="A suggested one-day path" title="Your first 24 hours" subtitle="A realistic order of work. Your own pace will differ, and the AI drafts everything for you to review.">
      <ol className="relative mx-auto max-w-3xl space-y-8 border-l-2 border-dashed border-border pl-8">
        {steps.map((s, i) => (
          <li key={s.title} className="relative rounded-2xl border border-border bg-background p-5 shadow-[var(--shadow-card)]">
            <span aria-hidden className="absolute -left-[3.2rem] top-4 flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-accent to-hero-end text-sm font-bold text-white shadow-lg shadow-accent/30">{i + 1}</span>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{s.time}</p>
            <h3 className="mt-1 text-lg font-bold text-primary">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
