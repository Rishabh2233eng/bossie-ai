import { Hero } from "@/components/marketing/hero";
import { HowItWorksSection } from "@/components/marketing/how-it-works-section";
import { FeaturesSection } from "@/components/marketing/features-section";
import { InterviewPreview, IntelligencePreview, FundingSection } from "@/components/marketing/previews";
import { PricingSection } from "@/components/marketing/pricing-section";
import { FaqSection } from "@/components/marketing/faq-section";
import { CtaSection } from "@/components/marketing/cta-section";

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorksSection />
      <FeaturesSection />
      <InterviewPreview />
      <IntelligencePreview />
      <FundingSection />
      <PricingSection />
      <FaqSection />
      <CtaSection />
    </>
  );
}
