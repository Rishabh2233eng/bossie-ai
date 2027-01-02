"use client";

import { createContext, useContext } from "react";
import { translate, type Locale } from "@/lib/i18n";

const Ctx = createContext<Locale>("en");

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

export function useT() {
  const locale = useContext(Ctx);
  return { locale, t: (key: string, vars?: Record<string, string | number>, fallback?: string) => translate(locale, key, vars, fallback) };
}
