import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { siteConfig } from "@/config/site";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return (
    <Section title="Contact and support" subtitle="Questions, feedback or issues? Send us a message.">
      <div className="mx-auto max-w-xl">
        <ContactForm email={siteConfig.supportEmail} />
      </div>
    </Section>
  );
}
