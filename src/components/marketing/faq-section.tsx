import { Section } from "./section";
import { getFaqs } from "@/lib/content/site";

export async function FaqSection() {
  const faqs = await getFaqs();
  return (
    <Section id="faq" title="Frequently asked questions">
      <div className="mx-auto max-w-3xl divide-y divide-border rounded-2xl border border-border">
        {faqs.map((f, i) => (
          <details key={i} className="group p-5">
            <summary className="cursor-pointer list-none font-medium text-primary">{f.q}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
