import { Section } from "./section";
import { features } from "@/config/features";

export function FeaturesSection() {
  return (
    <Section id="features" title="Everything a first-time founder needs" muted>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-2xl border border-border bg-background p-6 shadow-sm">
            <Icon className="h-6 w-6 text-accent" />
            <h3 className="mt-4 font-semibold text-primary">{title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
