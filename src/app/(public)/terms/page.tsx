import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default function Page() {
  return (
    <Section title="Terms and Conditions">
      <div className="mx-auto max-w-2xl space-y-4 text-muted-foreground">
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Placeholder draft. This page must be reviewed by qualified Indian legal professionals before public launch. It is not legal advice and does not claim legal compliance.
        </p>
        <p>These terms will describe acceptable use, subscriptions, refunds, AI output limitations and liability once reviewed.</p>
      </div>
    </Section>
  );
}
