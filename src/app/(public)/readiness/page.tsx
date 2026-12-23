import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { ReadinessCheck } from "@/components/marketing/readiness-check";

export const metadata: Metadata = { title: "Startup readiness check" };

export default function Page() {
  return (
    <Section eyebrow="Free, about 2 minutes" title="How ready is your startup idea?" subtitle="Twelve quick questions across four areas. No sign-up needed, and your answers stay in your browser.">
      <ReadinessCheck />
    </Section>
  );
}
