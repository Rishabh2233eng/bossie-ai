import { cookies } from "next/headers";
import { isLocale, translate, type Locale } from "./index";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get("lang")?.value;
  return isLocale(v) ? v : "en";
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: (key: string, vars?: Record<string, string | number>, fallback?: string) => translate(locale, key, vars, fallback) };
}
