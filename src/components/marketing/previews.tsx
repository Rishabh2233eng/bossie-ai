import { Section } from "./section";

const labels = [
  { name: "Verified fact", note: "Backed by a cited source and retrieval date" },
  { name: "AI estimate", note: "Model-generated, to be validated" },
  { name: "Your input", note: "Information you provided" },
  { name: "Assumption", note: "Needs validation before you rely on it" },
];

const funding = [
  "Angel investors", "Venture capital", "Government schemes", "Grants",
  "Incubators", "Accelerators", "Crowdfunding", "Bank finance", "Corporate programs",
];

export function InterviewPreview() {
  return (
    <Section title="An interviewer that adapts to you" subtitle="No rigid questionnaire. Each question depends on what you have already said.">
      <div className="mx-auto max-w-2xl space-y-3 rounded-2xl border border-border bg-muted p-5">
        <div className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm bg-primary p-3 text-sm text-primary-foreground">
          My business idea is a healthy meal delivery service for working professionals.
        </div>
        <div className="max-w-[80%] rounded-2xl rounded-bl-sm bg-white p-3 text-sm shadow-sm">
          Who exactly do you picture ordering, and what makes them choose you over their current option?
        </div>
        <p className="text-center text-[11px] text-muted-foreground">Illustrative example conversation.</p>
      </div>
    </Section>
  );
}

export function IntelligencePreview() {
  return (
    <Section title="Business intelligence you can trust" subtitle="Every important claim is labelled so you know what is solid and what still needs checking." muted>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {labels.map((l) => (
          <div key={l.name} className="rounded-2xl border border-border bg-background p-5">
            <p className="font-semibold text-primary">{l.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{l.note}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function FundingSection() {
  return (
    <Section title="Funding discovery for India" subtitle="Listings are drawn from official sources and checked by admins. A match is never a guarantee of funding.">
      <div className="flex flex-wrap justify-center gap-2">
        {funding.map((f) => (
          <span key={f} className="rounded-full border border-border px-4 py-1.5 text-sm text-primary">{f}</span>
        ))}
      </div>
    </Section>
  );
}
