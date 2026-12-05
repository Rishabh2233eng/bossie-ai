import {
  PLAN_SECTIONS, SPECS, type Kind, type Slide, type PlanContent, type DeckContent,
  type NamesContent, type BrandingContent, type MarketingContent,
} from "@/lib/toolkit/toolkit";
import type { Block } from "./safe";

export function deckForExport(c: DeckContent): Slide[] {
  const out: Slide[] = [];
  for (const s of c.slides) {
    out.push(s);
    if (s.key === "financials" && c.figures && c.figures.length) {
      out.push({
        key: "figures",
        title: "Key figures (estimates)",
        bullets: c.figures.slice(0, 6).map((f) => f.label + ": " + f.value).concat(["From the founder's saved assumptions. Estimates, not forecasts."]),
      });
    }
  }
  return out;
}

export function blocksFor(kind: Kind, content: unknown): Block[] {
  const b: Block[] = [];
  if (kind === "plan") {
    const c = content as PlanContent;
    for (const [i, s] of PLAN_SECTIONS.entries()) {
      const sec = c.sections[s.key];
      if (!sec) continue;
      b.push({ t: "h2", text: i + 1 + ". " + s.title });
      sec.paragraphs.forEach((p) => b.push({ t: "p", text: p }));
      if (s.key === "financial_projections" && c.figures) {
        b.push({ t: "p", text: "Key figures from the founder's saved model:" });
        c.figures.forEach((f) => b.push({ t: "li", text: f.label + ": " + f.value }));
        b.push({ t: "small", text: "Estimates built from the founder's own assumptions. Not forecasts or promises." });
      }
    }
  } else if (kind === "names") {
    const c = content as NamesContent;
    b.push({ t: "small", text: "Domain ideas are suggestions only. Availability and trademarks have NOT been checked." });
    c.names.forEach((n) => {
      b.push({ t: "h2", text: n.name });
      b.push({ t: "p", text: n.meaning });
      b.push({ t: "p", text: "Positioning: " + n.positioning });
      n.domains.forEach((d) => b.push({ t: "li", text: "Domain idea: " + d }));
    });
  } else if (kind === "branding") {
    const c = content as BrandingContent;
    b.push({ t: "h2", text: "Brand personality" });
    c.personality.forEach((p) => b.push({ t: "li", text: p }));
    b.push({ t: "h2", text: "Colours" });
    c.colors.forEach((col) => b.push({ t: "li", text: col.name + " " + col.hex + ": " + col.usage }));
    b.push({ t: "h2", text: "Typography" });
    b.push({ t: "p", text: "Headings: " + c.typography.heading + ". Body: " + c.typography.body + "." });
    if (c.typography.rationale) b.push({ t: "p", text: c.typography.rationale });
    b.push({ t: "h2", text: "Tagline ideas" });
    c.taglines.forEach((t) => b.push({ t: "li", text: t }));
    if (c.logo_concepts.length) {
      b.push({ t: "h2", text: "Logo concepts (written ideas, no images)" });
      c.logo_concepts.forEach((l) => b.push({ t: "p", text: l.title + ": " + l.description }));
    }
  } else if (kind === "marketing") {
    const c = content as MarketingContent;
    b.push({ t: "h2", text: "Social media posts" });
    c.social_posts.forEach((p) => b.push({ t: "p", text: "[" + p.platform + "] " + p.text }));
    b.push({ t: "h2", text: "Advertising ideas" });
    c.ad_ideas.forEach((t) => b.push({ t: "li", text: t }));
    b.push({ t: "h2", text: "Customer acquisition" });
    c.acquisition.forEach((t) => b.push({ t: "li", text: t }));
    b.push({ t: "h2", text: "Website copy" });
    b.push({ t: "p", text: c.website_copy.headline });
    if (c.website_copy.subheadline) b.push({ t: "p", text: c.website_copy.subheadline });
    c.website_copy.sections.forEach((s) => b.push({ t: "p", text: (s.heading ? s.heading + ": " : "") + s.text }));
    b.push({ t: "h2", text: "Email campaign" });
    c.email_campaign.forEach((e) => { b.push({ t: "p", text: "Subject: " + e.subject }); b.push({ t: "p", text: e.body }); });
    b.push({ t: "h2", text: "Product descriptions" });
    c.product_descriptions.forEach((p) => b.push({ t: "p", text: (p.name ? p.name + ": " : "") + p.text }));
  }
  return b;
}

export function kindTitle(kind: Kind): string {
  return SPECS[kind].label;
}
