import { Section } from "./section";

const faqs = [
  { q: "Does the AI guarantee my business will succeed?", a: "No. Analysis and financial projections are estimates based on your inputs and stated assumptions. They are not promises." },
  { q: "Where do the facts in my report come from?", a: "Important external claims should carry a source, link and retrieval date. Anything without verification is labelled as an estimate or assumption." },
  { q: "Does matching a funding opportunity mean I will get funded?", a: "No. A match only shows how your profile compares with published eligibility. Always confirm details on the official website." },
  { q: "Can I manage more than one business idea?", a: "Yes. Plan limits apply: the Free plan includes one active idea and Professional supports multiple." },
  { q: "Is my data private?", a: "Each account can only access its own business data. See the privacy page for details, which are pending legal review." },
];

export function FaqSection() {
  return (
    <Section id="faq" title="Frequently asked questions">
      <div className="mx-auto max-w-3xl divide-y divide-border rounded-2xl border border-border">
        {faqs.map((f) => (
          <details key={f.q} className="group p-5">
            <summary className="cursor-pointer list-none font-medium text-primary">{f.q}</summary>
            <p className="mt-2 text-sm text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}
