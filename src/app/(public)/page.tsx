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
import { getT } from "@/lib/i18n/server";

export default async function HomePage() {
  const { t } = await getT();
  return (
    <>
      <Hero />
      <Ticker />
      <ServicesSection />
      <ShowcaseSection />
      <DayPlanSection />
      <Section id="check" eyebrow={t("rd_eyebrow")} title={t("rd_title")} subtitle={t("rd_sub")}>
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
