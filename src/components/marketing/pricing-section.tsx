import Link from "next/link";
import { Check } from "lucide-react";
import { Section } from "./section";
import { Button } from "@/components/ui/button";
import { plans as fallback, type Plan } from "@/config/plans";
import { createClient } from "@/lib/supabase/server";
import { formatINR, cn } from "@/lib/utils";

async function loadPlans(): Promise<Plan[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("plans").select("code,name,tagline,price_inr,feature_list").eq("active", true).order("sort_order");
    if (error || !data || data.length === 0) return fallback;
    return data.map((p) => ({
      id: String(p.code), name: String(p.name), priceInr: Number(p.price_inr), tagline: String(p.tagline ?? ""),
      features: Array.isArray(p.feature_list) ? p.feature_list.map(String) : [], highlighted: p.code === "starter",
    }));
  } catch {
    return fallback;
  }
}

export async function PricingSection({ withHeading = true }: { withHeading?: boolean }) {
  const list = await loadPlans();
  return (
    <Section
      id="pricing"
      title={withHeading ? "Simple pricing in rupees" : undefined}
      subtitle={withHeading ? "Start free. Upgrade when you need more." : undefined}
      muted
    >
      <div className="grid gap-6 md:grid-cols-3">
        {list.map((p) => (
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
              <Link href={p.priceInr === 0 ? "/signup" : "/dashboard/billing"}>{p.priceInr === 0 ? "Start free" : "Choose " + p.name}</Link>
            </Button>
          </div>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Prices are initial test values and may change. Paid plans are billed monthly in rupees through Razorpay.
      </p>
    </Section>
  );
}
