export type Kind = "names" | "branding" | "plan" | "deck" | "marketing";
export type Part = { id: number; keys: string[] };
export type Fig = { label: string; value: string };

export const PLAN_SECTIONS = [
  { key: "executive_summary", title: "Executive summary" },
  { key: "business_description", title: "Business description" },
  { key: "products_services", title: "Products and services" },
  { key: "market_analysis", title: "Market analysis" },
  { key: "marketing_strategy", title: "Marketing strategy" },
  { key: "operations_plan", title: "Operations plan" },
  { key: "management_structure", title: "Management structure" },
  { key: "financial_projections", title: "Financial projections" },
  { key: "funding_requirements", title: "Funding requirements" },
  { key: "risk_analysis", title: "Risk analysis" },
] as const;

export const DECK_SLIDES = [
  { key: "title", title: "Title" },
  { key: "problem", title: "Problem" },
  { key: "solution", title: "Solution" },
  { key: "product", title: "Product" },
  { key: "market", title: "Market opportunity" },
  { key: "business_model", title: "Business model" },
  { key: "competition", title: "Competition" },
  { key: "go_to_market", title: "Go-to-market strategy" },
  { key: "financials", title: "Financial projections" },
  { key: "team", title: "Team" },
  { key: "funding", title: "Funding requirements" },
  { key: "vision", title: "Vision" },
] as const;

const planKeys: string[] = PLAN_SECTIONS.map((s) => s.key);
const deckKeys: string[] = DECK_SLIDES.map((s) => s.key);
const marketingKeys = ["social_posts", "ad_ideas", "acquisition", "website_copy", "email_campaign", "product_descriptions"];

function chunk(keys: string[], sizes: number[]): Part[] {
  let i = 0;
  return sizes.map((n, idx) => {
    const p = { id: idx + 1, keys: keys.slice(i, i + n) };
    i += n;
    return p;
  });
}

export const SPECS: Record<Kind, { label: string; needsInterview: boolean; parts: Part[] }> = {
  names: { label: "Business names", needsInterview: false, parts: [{ id: 1, keys: ["names"] }] },
  branding: { label: "Brand identity", needsInterview: false, parts: [{ id: 1, keys: ["personality", "colors", "typography", "taglines", "logo_concepts"] }] },
  plan: { label: "Business plan", needsInterview: true, parts: chunk(planKeys, [4, 3, 3]) },
  deck: { label: "Pitch deck", needsInterview: true, parts: chunk(deckKeys, [4, 4, 4]) },
  marketing: { label: "Marketing toolkit", needsInterview: false, parts: chunk(marketingKeys, [3, 3]) },
};

export function kindPath(kind: Kind): string {
  if (kind === "plan") return "/dashboard/business-plan";
  if (kind === "deck") return "/dashboard/pitch-deck";
  if (kind === "marketing") return "/dashboard/marketing";
  return "/dashboard/branding";
}

export function docTitle(kind: Kind, ideaTitle: string, version: number): string {
  return (SPECS[kind].label + " v" + version + ": " + ideaTitle).slice(0, 290);
}

export type PlanContent = { sections: Record<string, { paragraphs: string[] }>; figures: Fig[] | null; generated_at: string };
export type Slide = { key: string; title: string; bullets: string[] };
export type DeckContent = { slides: Slide[]; figures: Fig[] | null; generated_at: string };
export type NamesContent = { names: { name: string; meaning: string; positioning: string; domains: string[] }[]; generated_at: string };
export type BrandingContent = {
  personality: string[];
  colors: { name: string; hex: string; usage: string }[];
  typography: { heading: string; body: string; rationale: string };
  taglines: string[];
  logo_concepts: { title: string; description: string }[];
  generated_at: string;
};
export type MarketingContent = {
  social_posts: { platform: string; text: string }[];
  ad_ideas: string[];
  acquisition: string[];
  website_copy: { headline: string; subheadline: string; sections: { heading: string; text: string }[] };
  email_campaign: { subject: string; body: string }[];
  product_descriptions: { name: string; text: string }[];
  generated_at: string;
};

/* ----- tolerant readers ----- */
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function str(v: unknown, max: number): string {
  if (typeof v === "string") return v.trim().slice(0, max);
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map((x) => str(x, max)).filter(Boolean).join(" ").slice(0, max);
  return "";
}
function list(v: unknown, max: number, itemMax: number): string[] {
  const arr = Array.isArray(v) ? v : typeof v === "string" && v.trim() ? [v] : [];
  return arr
    .map((x) => (isObj(x) ? str(x.text ?? x.point ?? x.description ?? "", itemMax) : str(x, itemMax)))
    .filter(Boolean)
    .slice(0, max);
}
const objs = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);

function paragraphs(v: unknown): string[] {
  let raw: unknown = v;
  if (isObj(v)) raw = v.paragraphs ?? v.text ?? v.content ?? v.summary ?? "";
  const arr = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/\n{2,}/) : [];
  return arr.map((x) => str(x, 900)).filter(Boolean).slice(0, 5);
}

function cleanDomain(d: string): string {
  const x = d.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").trim();
  return /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(x) ? x : "";
}

function slide(key: string, v: unknown) {
  if (!isObj(v)) throw new Error("Bad slide " + key);
  const def = DECK_SLIDES.find((s) => s.key === key);
  const title = str(v.title, 100) || def?.title || key;
  const bullets = list(v.bullets ?? v.points, 6, 220);
  if (!bullets.length) throw new Error("Empty slide " + key);
  return { title, bullets };
}

function need<T>(arr: T[], min: number, what: string): T[] {
  if (arr.length < min) throw new Error("Not enough " + what);
  return arr;
}

type Norm = (v: unknown) => unknown;
const NORM: Record<Kind, Record<string, Norm>> = {
  names: {
    names: (v) =>
      need(
        objs(v)
          .map((o) => ({
            name: str(o.name, 60),
            meaning: str(o.meaning, 200),
            positioning: str(o.positioning, 200),
            domains: list(o.domains ?? o.domain_ideas, 3, 60).map(cleanDomain).filter(Boolean),
          }))
          .filter((n) => n.name)
          .slice(0, 10),
        3,
        "names"
      ),
  },
  branding: {
    personality: (v) => need(list(v, 6, 60), 1, "traits"),
    colors: (v) =>
      need(
        objs(v)
          .map((o) => ({ name: str(o.name, 40), hex: str(o.hex, 9).toUpperCase(), usage: str(o.usage, 120) }))
          .filter((c) => /^#[0-9A-F]{6}$/.test(c.hex))
          .slice(0, 6),
        2,
        "colours"
      ),
    typography: (v) => {
      if (!isObj(v)) throw new Error("Bad typography");
      const t = { heading: str(v.heading, 60), body: str(v.body, 60), rationale: str(v.rationale, 300) };
      if (!t.heading || !t.body) throw new Error("Incomplete typography");
      return t;
    },
    taglines: (v) => need(list(v, 6, 100), 1, "taglines"),
    logo_concepts: (v) =>
      objs(v)
        .map((o) => ({ title: str(o.title, 80), description: str(o.description, 400) }))
        .filter((c) => c.description)
        .slice(0, 4),
  },
  plan: Object.fromEntries(
    planKeys.map((k) => [
      k,
      (v: unknown) => {
        const p = paragraphs(v);
        if (!p.length) throw new Error("Empty section " + k);
        return { paragraphs: p };
      },
    ])
  ),
  deck: Object.fromEntries(deckKeys.map((k) => [k, (v: unknown) => slide(k, v)])),
  marketing: {
    social_posts: (v) =>
      need(
        objs(v)
          .map((o) => ({ platform: str(o.platform, 30) || "Social", text: str(o.text ?? o.post, 600) }))
          .filter((p) => p.text)
          .slice(0, 6),
        1,
        "posts"
      ),
    ad_ideas: (v) => need(list(v, 6, 300), 1, "ad ideas"),
    acquisition: (v) => need(list(v, 6, 300), 1, "strategies"),
    website_copy: (v) => {
      if (!isObj(v)) throw new Error("Bad website copy");
      const headline = str(v.headline, 150);
      if (!headline) throw new Error("Missing headline");
      return {
        headline,
        subheadline: str(v.subheadline, 250),
        sections: objs(v.sections)
          .map((o) => ({ heading: str(o.heading, 100), text: str(o.text, 600) }))
          .filter((s) => s.text)
          .slice(0, 5),
      };
    },
    email_campaign: (v) =>
      need(
        objs(v)
          .map((o) => ({ subject: str(o.subject, 150), body: str(o.body ?? o.text, 1200) }))
          .filter((e) => e.subject && e.body)
          .slice(0, 4),
        1,
        "emails"
      ),
    product_descriptions: (v) =>
      need(
        objs(v)
          .map((o) => ({ name: str(o.name, 100), text: str(o.text ?? o.description, 500) }))
          .filter((p) => p.text)
          .slice(0, 5),
        1,
        "descriptions"
      ),
  },
};

export function normalizePart(kind: Kind, raw: unknown, keys: string[]): Record<string, unknown> {
  if (!isObj(raw)) throw new Error("Unexpected shape");
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    if (!(k in raw)) throw new Error("Missing " + k);
    out[k] = NORM[kind][k](raw[k]);
  }
  return out;
}

export function normalizeAll(kind: Kind, raw: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of SPECS[kind].parts) Object.assign(out, normalizePart(kind, raw, p.keys));
  return out;
}

export function assembleDeck(flat: Record<string, unknown>): Slide[] {
  return DECK_SLIDES.map((d) => {
    const s = flat[d.key] as { title: string; bullets: string[] };
    return { key: d.key, title: s.title, bullets: s.bullets };
  });
}

export function normalizeDeckSlides(v: unknown): Slide[] {
  if (!Array.isArray(v) || v.length !== DECK_SLIDES.length) throw new Error("The deck must have exactly " + DECK_SLIDES.length + " slides.");
  return v.map((s, i) => {
    if (!isObj(s)) throw new Error("Bad slide.");
    const title = str(s.title, 100);
    const bullets = list(s.bullets, 6, 220);
    if (!title) throw new Error("Slide " + (i + 1) + " needs a title.");
    if (!bullets.length) throw new Error("Slide " + (i + 1) + " needs at least one bullet.");
    return { key: DECK_SLIDES[i].key, title, bullets };
  });
}

// Short summaries of parts already written, used to keep later parts consistent.
export function digest(kind: Kind, flat: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObj(flat)) return out;
  for (const p of SPECS[kind].parts) {
    for (const k of p.keys) {
      if (!(k in flat)) continue;
      const v = flat[k];
      let t = "";
      if (isObj(v) && Array.isArray(v.paragraphs)) t = str(v.paragraphs[0], 200);
      else if (isObj(v) && Array.isArray(v.bullets)) t = str((v.bullets as unknown[]).slice(0, 2), 200);
      else t = str(v, 200);
      if (t) out[k] = t;
    }
  }
  return out;
}
