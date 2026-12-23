import { Section } from "./section";

const slides = ["Title", "Problem", "Solution", "Product", "Market", "Model", "Competition", "Go-to-market", "Financials", "Team", "Funding", "Vision"];
const rows = [
  ["Example Angel Network", "Drafted", "bg-amber-50 text-amber-900"],
  ["Example Seed Fund", "Contacted", "bg-blue-50 text-blue-800"],
  ["Example Accelerator", "Replied", "bg-green-50 text-green-800"],
] as const;

export function ShowcaseSection() {
  return (
    <Section id="showcase" eyebrow="See it in action" title="Built to get you to real conversations" subtitle="Two of the tools founders use most. These screens are illustrative, not real data.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-background p-5 transition-shadow hover:shadow-xl">
          <p className="text-sm font-semibold text-primary">Investor outreach tracker</p>
          <ul className="mt-4 space-y-3">
            {rows.map(([n, s, c]) => (
              <li key={n} className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                <span className="text-primary">{n}</span>
                <span className={"rounded-full px-2 py-0.5 text-xs font-medium " + c}>{s}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">Every message is reviewed by you before it is sent, and every reply is logged.</p>
        </div>
        <div className="rounded-2xl border border-border bg-background p-5 transition-shadow hover:shadow-xl">
          <p className="text-sm font-semibold text-primary">12-slide pitch deck</p>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slides.map((s, i) => (
              <div key={s} className="aspect-video rounded-lg bg-linear-to-br from-hero-start to-hero-end p-2 text-[10px] font-medium leading-tight text-white transition-transform hover:-translate-y-0.5">
                <span className="opacity-90">{i + 1}</span><br />{s}
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Edit every slide, then export as PDF or PowerPoint.</p>
        </div>
      </div>
    </Section>
  );
}
