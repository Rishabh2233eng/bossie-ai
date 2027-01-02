import { en } from "./en";
import { hi } from "./hi";

export type Locale = "en" | "hi";
export const LOCALES: Locale[] = ["en", "hi"];
export type Key = keyof typeof en;
export const DICT: Record<Locale, Record<string, string>> = { en, hi };

export const isLocale = (v: unknown): v is Locale => v === "en" || v === "hi";
export const navKey = (label: string) => "nav_" + label.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_+|_+$/g, "");

// Falls back to English, then to the fallback text, then to the key itself.
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>, fallback?: string): string {
  const raw = DICT[locale][key] ?? DICT.en[key] ?? fallback ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : raw;
}
