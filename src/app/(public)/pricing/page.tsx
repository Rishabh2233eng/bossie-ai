import type { Metadata } from "next";
import { PricingSection } from "@/components/marketing/pricing-section";
import { FaqSection } from "@/components/marketing/faq-section";

export const metadata: Metadata = { title: "Pricing" };

export default function Page() {
  return (
    <>
      <PricingSection />
      <FaqSection />
    </>
  );
}
