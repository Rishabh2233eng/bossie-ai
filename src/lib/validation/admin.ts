import { z } from "zod";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const num = (v: FormDataEntryValue | null) => {
  const s = text(v);
  return s === "" ? NaN : Number(s);
};

const intIn = (min: number, max: number) =>
  z.number({ error: "Enter whole numbers only." }).int("Enter whole numbers only.").min(min, "A number is below its minimum.").max(max, "A number is above its maximum.");

export const planSchema = z.object({
  name: z.string().min(1, "Enter a plan name.").max(50, "Plan name is too long."),
  tagline: z.string().max(150, "Tagline is too long."),
  price_inr: intIn(0, 100000),
  max_ideas: intIn(1, 50),
  ai_messages_per_day: intIn(1, 5000),
  reports_per_day: intIn(1, 200),
  active: z.boolean(),
  feature_list: z.array(z.string().max(120, "Each feature line must be 120 characters or fewer.")).max(10, "Use at most 10 feature lines."),
});

export function parsePlanForm(fd: FormData, code: string) {
  const parsed = planSchema.safeParse({
    name: text(fd.get("name")),
    tagline: text(fd.get("tagline")),
    price_inr: num(fd.get("price_inr")),
    max_ideas: num(fd.get("max_ideas")),
    ai_messages_per_day: num(fd.get("ai_messages_per_day")),
    reports_per_day: num(fd.get("reports_per_day")),
    active: fd.get("active") === "on",
    feature_list: text(fd.get("feature_list")).split("\n").map((l) => l.trim()).filter(Boolean),
  });
  if (!parsed.success) return parsed;
  const d = parsed.data;
  const bad = (message: string) => ({ success: false as const, error: { issues: [{ message }] } });
  if (code === "free" && d.price_inr !== 0) return bad("The Free plan must cost 0.");
  if (code === "free" && !d.active) return bad("The Free plan must stay active.");
  if (code !== "free" && d.price_inr < 1) return bad("A paid plan must cost at least 1 rupee.");
  return parsed;
}

export const MAX_FAQS = 12;
export type Faq = { q: string; a: string };

export function parseFaqForm(fd: FormData): { ok: true; items: Faq[] } | { ok: false; error: string } {
  const items: Faq[] = [];
  for (let i = 0; i < MAX_FAQS; i++) {
    const q = text(fd.get("q" + i));
    const a = text(fd.get("a" + i));
    if (!q && !a) continue;
    if (!q || !a) return { ok: false, error: "Item " + (i + 1) + ": each question needs an answer, and each answer needs a question." };
    if (q.length > 200) return { ok: false, error: "Item " + (i + 1) + ": the question is too long (max 200 characters)." };
    if (a.length > 1000) return { ok: false, error: "Item " + (i + 1) + ": the answer is too long (max 1000 characters)." };
    items.push({ q, a });
  }
  if (items.length === 0) return { ok: false, error: "Add at least one question, or use Reset to default." };
  return { ok: true, items };
}

export function parseAboutForm(fd: FormData): { ok: true; paragraphs: string[] } | { ok: false; error: string } {
  const paragraphs = text(fd.get("about")).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length === 0) return { ok: false, error: "Enter some text, or use Reset to default." };
  if (paragraphs.length > 8) return { ok: false, error: "Use at most 8 paragraphs." };
  if (paragraphs.some((p) => p.length > 800)) return { ok: false, error: "Each paragraph must be 800 characters or fewer." };
  return { ok: true, paragraphs };
}
