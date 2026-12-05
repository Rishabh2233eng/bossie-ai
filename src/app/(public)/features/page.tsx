import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { FeaturesSection } from "@/components/marketing/features-section";
import { CtaSection } from "@/components/marketing/cta-section";

export const metadata: Metadata = { title: "Features" };

export default function Page() {
  return (
    <>
      <Section title="Features" subtitle="Features are being released module by module, so some tools may not be live yet." >
        <></>
      </Section>
      <FeaturesSection />
      <CtaSection />
    </>
  );
}
