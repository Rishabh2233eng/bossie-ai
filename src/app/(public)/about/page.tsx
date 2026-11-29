import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return (
    <Section title={"About " + siteConfig.name}>
      <div className="mx-auto max-w-2xl space-y-4 text-muted-foreground">
        <p>{siteConfig.name} is an AI-powered platform that helps first-time founders in India turn an idea into a structured startup plan.</p>
        <p>We believe in honest tools: analysis is labelled by source, projections are estimates, and funding matches are never presented as guarantees.</p>
        <p className="text-sm">Company details (registered name, address, team) will be added here before public launch.</p>
      </div>
    </Section>
  );
}
