import { Check, X } from "lucide-react";
import { Section } from "./section";

const old = ["Scattered documents, templates and spreadsheets", "Cold emails written from scratch", "Funding pages hunted one by one", "Not sure if your idea is ready"];
const now = ["One workspace from idea to investor email", "AI drafts that you review and approve", "Programmes matched with reasons, from official sources", "A readiness score with clear next steps"];

export function CompareSection() {
  return (
    <Section eyebrow="Why founders switch" title="The old way versus a single workspace">
      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-background p-6">
          <h3 className="text-lg font-bold text-muted-foreground">Doing it yourself</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">{old.map((o) => (<li key={o} className="flex gap-2"><X className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />{o}</li>))}</ul>
        </div>
        <div className="rounded-3xl border border-accent/60 bg-linear-to-br from-accent/15 to-transparent p-6 shadow-xl shadow-accent/10">
          <h3 className="text-lg font-bold text-primary">With Bossie AI</h3>
          <ul className="mt-4 space-y-3 text-sm text-primary">{now.map((o) => (<li key={o} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{o}</li>))}</ul>
        </div>
      </div>
    </Section>
  );
}
