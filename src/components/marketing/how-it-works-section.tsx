import { Section } from "./section";

export const steps = [
  { title: "Share your idea", body: "Tell the AI what you want to build, in your own words." },
  { title: "Answer smart questions", body: "The interviewer adapts to your answers, experience and budget." },
  { title: "Get your analysis", body: "Receive a structured report with sources and assumptions clearly labelled." },
  { title: "Build and launch", body: "Create your plan, brand, financial model, pitch deck and roadmap." },
];

export function HowItWorksSection() {
  return (
    <Section id="how" title="How it works" subtitle="From a rough idea to a structured startup plan in four steps.">
      <ol className="grid gap-6 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-2xl border border-border p-6">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{i + 1}</span>
            <h3 className="mt-4 font-semibold text-primary">{s.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
