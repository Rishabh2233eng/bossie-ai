import type { Metadata } from "next";
import { HowItWorksSection } from "@/components/marketing/how-it-works-section";
import { IntelligencePreview } from "@/components/marketing/previews";
import { CtaSection } from "@/components/marketing/cta-section";

export const metadata: Metadata = { title: "How it works" };

export default function Page() {
  return (
    <>
      <HowItWorksSection />
      <IntelligencePreview />
      <CtaSection />
    </>
  );
}
