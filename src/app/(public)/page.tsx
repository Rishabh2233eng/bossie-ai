import { Hero } from "@/components/marketing/hero";
import { ServicesSection } from "@/components/marketing/services-section";
import { DayPlanSection } from "@/components/marketing/day-plan-section";
import { HowItWorksSection } from "@/components/marketing/how-it-works-section";
import { InterviewPreview, IntelligencePreview } from "@/components/marketing/previews";
import { PricingSection } from "@/components/marketing/pricing-section";
import { FaqSection } from "@/components/marketing/faq-section";
import { CtaSection } from "@/components/marketing/cta-section";

export default function HomePage() {
  return (
    <>
      <Hero />
      <ServicesSection />
      <DayPlanSection />
      <HowItWorksSection />
      <InterviewPreview />
      <IntelligencePreview />
      <PricingSection />
      <FaqSection />
      <CtaSection />
    </>
  );
}
