import { createClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";

export type Faq = { q: string; a: string };

export const DEFAULT_FAQS: Faq[] = [
  { q: "Does the AI guarantee my business will succeed?", a: "No. Analysis and financial projections are estimates based on your inputs and stated assumptions. They are not promises." },
  { q: "Where do the facts in my report come from?", a: "Important external claims should carry a source, link and retrieval date. Anything without verification is labelled as an estimate or assumption." },
  { q: "Does matching a funding opportunity mean I will get funded?", a: "No. A match only shows how your profile compares with published eligibility. Always confirm details on the official website." },
  { q: "Can I manage more than one business idea?", a: "Yes, on plans that allow it. The Free plan includes one active idea and higher plans allow more." },
  { q: "Is my data private?", a: "Each account can only access its own business data. See the privacy page for details, which are pending legal review." },
];

export function defaultAbout(): string[] {
  return [
    siteConfig.name + " is an AI-powered platform that helps first-time founders in India turn an idea into a structured startup plan.",
    "We believe in honest tools: analysis is labelled by source, projections are estimates, and funding matches are never presented as guarantees.",
    "Company details (registered name, address, team) will be added here before public launch.",
  ];
}

async function read(key: "faq" | "about"): Promise<unknown> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_content").select("value").eq("key", key).maybeSingle();
    return data?.value ?? null;
  } catch {
    return null;
  }
}

export async function getFaqs(): Promise<Faq[]> {
  const v = await read("faq");
  if (Array.isArray(v)) {
    const items = v
      .filter((x): x is Faq => !!x && typeof (x as Faq).q === "string" && typeof (x as Faq).a === "string")
      .map((x) => ({ q: x.q, a: x.a }));
    if (items.length) return items;
  }
  return DEFAULT_FAQS;
}

export async function getAbout(): Promise<string[]> {
  const v = await read("about");
  if (Array.isArray(v)) {
    const items = v.filter((x): x is string => typeof x === "string" && x.trim() !== "");
    if (items.length) return items;
  }
  return defaultAbout();
}

export async function storedContentKeys(): Promise<string[]> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("site_content").select("key");
    return (data ?? []).map((r) => String(r.key));
  } catch {
    return [];
  }
}
