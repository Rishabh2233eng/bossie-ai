import {
  PLAN_SECTIONS, type PlanContent, type NamesContent, type BrandingContent, type MarketingContent,
} from "@/lib/toolkit/toolkit";

const card = "rounded-2xl border border-border bg-background p-5";
const note = "rounded-lg bg-amber-50 p-3 text-xs text-amber-900";

export function PlanView({ plan }: { plan: PlanContent }) {
  return (
    <div className="space-y-4">
      <p className={note}>AI-generated draft. Read every section, correct anything that is wrong, and check facts yourself before sharing it with anyone.</p>
      {PLAN_SECTIONS.map((s, i) => {
        const sec = plan.sections[s.key];
        if (!sec) return null;
        return (
          <section key={s.key} className={card}>
            <h2 className="text-lg font-semibold text-primary">{i + 1}. {s.title}</h2>
            {sec.paragraphs.map((p, j) => (<p key={j} className="mt-2 text-sm">{p}</p>))}
            {s.key === "financial_projections" && plan.figures && (
              <div className="mt-3 overflow-x-auto">
                <p className="mb-1 text-xs text-muted-foreground">Calculated from your saved financial model (not written by the AI). Estimates, not forecasts.</p>
                <table className="w-full max-w-md text-left text-sm">
                  <tbody>
                    {plan.figures.map((f) => (
                      <tr key={f.label} className="border-t border-border"><td className="py-1 pr-3 text-muted-foreground">{f.label}</td><td className="py-1 font-medium">{f.value}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function NamesView({ c }: { c: NamesContent }) {
  return (
    <div className="space-y-3">
      <p className={note}>Domain ideas are suggestions only. Availability has NOT been checked and no trademark search has been done. Check a domain registrar and the trade mark registry (or a professional) before you commit to a name.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {c.names.map((n, i) => (
          <div key={i} className={card}>
            <p className="text-lg font-semibold text-primary">{n.name}</p>
            <p className="mt-1 text-sm">{n.meaning}</p>
            <p className="mt-1 text-xs text-muted-foreground">Positioning: {n.positioning}</p>
            {n.domains.length > 0 && <p className="mt-2 text-xs">Domain ideas: {n.domains.join(", ")}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function BrandingView({ c }: { c: BrandingContent }) {
  return (
    <div className="space-y-3">
      <div className={card}>
        <h3 className="font-semibold text-primary">Brand personality</h3>
        <p className="mt-1 text-sm">{c.personality.join(" · ")}</p>
      </div>
      <div className={card}>
        <h3 className="font-semibold text-primary">Colours</h3>
        <ul className="mt-2 grid gap-3 sm:grid-cols-2">
          {c.colors.map((col, i) => (
            <li key={i} className="flex items-center gap-3 text-sm">
              <span className="h-10 w-10 shrink-0 rounded-lg border border-border" style={{ background: col.hex }} />
              <span><span className="font-medium">{col.name}</span> <span className="text-muted-foreground">{col.hex}</span><br /><span className="text-xs text-muted-foreground">{col.usage}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div className={card}>
        <h3 className="font-semibold text-primary">Typography</h3>
        <p className="mt-1 text-sm">Headings: <b>{c.typography.heading}</b>. Body: <b>{c.typography.body}</b>.</p>
        {c.typography.rationale && <p className="mt-1 text-xs text-muted-foreground">{c.typography.rationale}</p>}
        <p className="mt-1 text-xs text-muted-foreground">Check each font&apos;s licence and availability before using it.</p>
      </div>
      <div className={card}>
        <h3 className="font-semibold text-primary">Tagline ideas</h3>
        <ul className="mt-1 list-disc pl-5 text-sm">{c.taglines.map((t, i) => (<li key={i}>{t}</li>))}</ul>
      </div>
      {c.logo_concepts.length > 0 && (
        <div className={card}>
          <h3 className="font-semibold text-primary">Logo concepts</h3>
          <p className="text-xs text-muted-foreground">Written ideas for a designer. No images are generated because no image service is connected.</p>
          <ul className="mt-2 space-y-2 text-sm">{c.logo_concepts.map((l, i) => (<li key={i}><b>{l.title}.</b> {l.description}</li>))}</ul>
        </div>
      )}
    </div>
  );
}

export function MarketingView({ c }: { c: MarketingContent }) {
  return (
    <div className="space-y-3">
      <p className={note}>AI-generated drafts. Edit them to match your real business, and only keep claims you can prove. Do not publish invented testimonials or statistics.</p>
      <section className={card}>
        <h3 className="font-semibold text-primary">Social media posts</h3>
        <ul className="mt-2 space-y-3 text-sm">{c.social_posts.map((p, i) => (<li key={i}><span className="text-xs font-medium text-accent">{p.platform}</span><p className="whitespace-pre-wrap">{p.text}</p></li>))}</ul>
      </section>
      <section className={card}>
        <h3 className="font-semibold text-primary">Advertising ideas</h3>
        <ul className="mt-1 list-disc pl-5 text-sm">{c.ad_ideas.map((t, i) => (<li key={i}>{t}</li>))}</ul>
      </section>
      <section className={card}>
        <h3 className="font-semibold text-primary">Customer acquisition strategies</h3>
        <ul className="mt-1 list-disc pl-5 text-sm">{c.acquisition.map((t, i) => (<li key={i}>{t}</li>))}</ul>
      </section>
      <section className={card}>
        <h3 className="font-semibold text-primary">Website copy</h3>
        <p className="mt-1 text-lg font-semibold">{c.website_copy.headline}</p>
        <p className="text-sm text-muted-foreground">{c.website_copy.subheadline}</p>
        <ul className="mt-2 space-y-2 text-sm">{c.website_copy.sections.map((s, i) => (<li key={i}><b>{s.heading}</b><p>{s.text}</p></li>))}</ul>
      </section>
      <section className={card}>
        <h3 className="font-semibold text-primary">Email campaign</h3>
        <ul className="mt-2 space-y-3 text-sm">{c.email_campaign.map((e, i) => (<li key={i}><b>Subject: {e.subject}</b><p className="whitespace-pre-wrap">{e.body}</p></li>))}</ul>
      </section>
      <section className={card}>
        <h3 className="font-semibold text-primary">Product descriptions</h3>
        <ul className="mt-2 space-y-2 text-sm">{c.product_descriptions.map((p, i) => (<li key={i}><b>{p.name}</b><p>{p.text}</p></li>))}</ul>
      </section>
    </div>
  );
}
