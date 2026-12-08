import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { siteConfig } from "@/config/site";
import { getAbout } from "@/lib/content/site";

export const metadata: Metadata = { title: "About" };

export default async function Page() {
  const paragraphs = await getAbout();
  return (
    <Section title={"About " + siteConfig.name}>
      <div className="mx-auto max-w-2xl space-y-4 text-muted-foreground">
        {paragraphs.map((p, i) => (<p key={i}>{p}</p>))}
      </div>
    </Section>
  );
}
