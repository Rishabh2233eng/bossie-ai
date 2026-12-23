import { Section } from "./section";
import { features } from "@/config/features";

export function FeaturesSection() {
  return (
    <Section id="features" eyebrow="Features" title="Everything a first-time founder needs" muted>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, body }) => (
          <div key={title} className="group rounded-3xl border border-border bg-background p-6 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-2xl">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-accent to-hero-end text-white shadow-lg shadow-accent/30"><Icon className="h-5 w-5" /></span>
            <h3 className="mt-5 font-bold text-primary">{title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
