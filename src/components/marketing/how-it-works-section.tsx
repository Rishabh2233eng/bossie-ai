import { Section } from "./section";

export const steps = [
  { title: "Share your idea", body: "Tell the AI what you want to build, in your own words." },
  { title: "Answer smart questions", body: "The interviewer adapts to your answers, experience and budget." },
  { title: "Get your analysis", body: "Receive a structured report with sources and assumptions clearly labelled." },
  { title: "Build and launch", body: "Create your plan, brand, financial model, pitch deck and roadmap." },
];

export function HowItWorksSection() {
  return (
    <Section id="how" eyebrow="How it works" title="From idea to structured plan in four steps" subtitle="No jargon and no blank page. The AI guides you one question at a time.">
      <ol className="grid gap-5 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="relative rounded-2xl border border-border bg-background p-6">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-accent to-[#1e3a8a] text-sm font-bold text-white shadow-sm">{i + 1}</span>
            <h3 className="mt-4 font-semibold text-primary">{s.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
