import { Hero } from "@/components/marketing/hero";
import { Ticker } from "@/components/marketing/ticker";
import { Section } from "@/components/marketing/section";
import { ServicesSection } from "@/components/marketing/services-section";
import { ShowcaseSection } from "@/components/marketing/showcase-section";
import { DayPlanSection } from "@/components/marketing/day-plan-section";
import { ReadinessCheck } from "@/components/marketing/readiness-check";
import { HowItWorksSection } from "@/components/marketing/how-it-works-section";
import { InterviewPreview, IntelligencePreview } from "@/components/marketing/previews";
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
      <Section id="check" eyebrow="Try it now" title="How ready is your idea?" subtitle="Six quick questions, no sign-up needed.">
        <ReadinessCheck />
      </Section>
      <HowItWorksSection />
      <InterviewPreview />
      <IntelligencePreview />
      <PricingSection />
      <FaqSection />
      <CtaSection />
    </>
  );
}
