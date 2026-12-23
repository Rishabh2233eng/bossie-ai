import { Hero } from "@/components/marketing/hero";
import { Ticker } from "@/components/marketing/ticker";
import { Section } from "@/components/marketing/section";
import { ServicesSection } from "@/components/marketing/services-section";
import { ShowcaseSection } from "@/components/marketing/showcase-section";
import { DayPlanSection } from "@/components/marketing/day-plan-section";
import { ReadinessCheck } from "@/components/marketing/readiness-check";
import { CompareSection } from "@/components/marketing/compare-section";
import { IntelligencePreview } from "@/components/marketing/previews";
import { PricingSection } from "@/components/marketing/pricing-section";
import { FaqSection } from "@/components/marketing/faq-section";
import { CtaSection } from "@/components/marketing/cta-section";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Ticker />
      <ServicesSection />
      <ShowcaseSection />
      <DayPlanSection />
      <Section id="check" eyebrow="Free readiness check" title="How ready is your startup idea?" subtitle="Twelve quick questions across four areas. Your answers stay in your browser.">
        <ReadinessCheck />
      </Section>
      <CompareSection />
      <IntelligencePreview />
      <PricingSection />
      <FaqSection />
      <CtaSection />
    </>
  );
}
