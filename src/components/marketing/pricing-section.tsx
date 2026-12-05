import Link from "next/link";
import { Check } from "lucide-react";
import { Section } from "./section";
import { Button } from "@/components/ui/button";
import { plans } from "@/config/plans";
import { formatINR, cn } from "@/lib/utils";

export function PricingSection({ withHeading = true }: { withHeading?: boolean }) {
  return (
    <Section
      id="pricing"
      title={withHeading ? "Simple pricing in rupees" : undefined}
      subtitle={withHeading ? "Start free. Upgrade when you need more." : undefined}
      muted
    >
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className={cn("flex flex-col rounded-2xl border bg-background p-6 shadow-sm", p.highlighted ? "border-accent ring-2 ring-accent" : "border-border")}>
            <h3 className="text-lg font-semibold text-primary">{p.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>
            <p className="mt-4 text-4xl font-bold text-primary">
              {formatINR(p.priceInr)}<span className="text-sm font-normal text-muted-foreground">{p.priceInr > 0 ? " /month" : ""}</span>
            </p>
            <ul className="mt-6 flex-1 space-y-2 text-sm">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{f}</li>
              ))}
            </ul>
            <Button asChild variant={p.highlighted ? "accent" : "outline"} className="mt-6">
              <Link href="/signup">{p.priceInr === 0 ? "Start free" : "Choose " + p.name}</Link>
            </Button>
          </div>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Prices are initial test values and may change. Paid checkout is not live yet.
      </p>
    </Section>
  );
}
