"use client";

import { useRouter } from "next/navigation";
import { useT } from "./provider";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const options: { id: Locale; short: string; label: string }[] = [
  { id: "en", short: "EN", label: "English" },
  { id: "hi", short: "हिं", label: "हिंदी (Hindi)" },
];

export function LanguageSwitcher() {
  const router = useRouter();
  const { locale, t } = useT();
  function pick(l: Locale) {
    if (l === locale) return;
    document.cookie = "lang=" + l + "; path=/; max-age=31536000; samesite=lax";
    router.refresh();
  }
  return (
    <div role="group" aria-label={t("ui_language")} className="inline-flex rounded-lg border border-border p-0.5 text-xs">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={locale === o.id} aria-label={o.label} onClick={() => pick(o.id)}
          className={cn("rounded-md px-2 py-1 font-semibold transition-colors", locale === o.id ? "bg-accent text-white" : "text-muted-foreground hover:text-primary")}>
          {o.short}
        </button>
      ))}
    </div>
  );
}
