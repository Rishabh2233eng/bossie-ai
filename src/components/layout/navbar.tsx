"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { BrandMark } from "./brand";
import { ThemeSwitcher } from "./theme-switcher";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useT } from "@/components/i18n/provider";
import { navKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { t } = useT();
  return (
    <header className="sticky top-0 z-50 px-3 pt-3">
      <div className="mx-auto max-w-6xl rounded-2xl border border-border bg-background/70 shadow-lg backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between px-4">
          <BrandMark name={siteConfig.name} />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {siteConfig.nav.map((item) => (
              <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}
                className={cn("rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted hover:text-primary", pathname === item.href ? "bg-muted font-semibold text-primary" : "text-muted-foreground")}>
                {t(navKey(item.label), undefined, item.label)}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <LanguageSwitcher />
            <ThemeSwitcher />
            <Button asChild variant="ghost"><Link href="/login">{t("ui_login")}</Link></Button>
            <Button asChild variant="accent"><Link href="/signup">{t("ui_start")}</Link></Button>
          </div>
          <button className="rounded-xl p-2 hover:bg-muted lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={open ? t("ui_close_menu") : t("ui_open_menu")} aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="animate-fade-up border-t border-border px-4 pb-4 lg:hidden">
            <nav className="flex flex-col py-2" aria-label="Mobile">
              {siteConfig.nav.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setOpen(false)}
                  className={cn("rounded-lg px-3 py-3 text-sm", pathname === item.href ? "bg-muted font-semibold text-primary" : "text-muted-foreground")}>{t(navKey(item.label), undefined, item.label)}</Link>
              ))}
            </nav>
            <div className="flex items-center justify-between py-2"><span className="text-sm text-muted-foreground">{t("ui_language")}</span><LanguageSwitcher /></div>
            <div className="flex items-center justify-between py-2"><span className="text-sm text-muted-foreground">{t("ui_theme")}</span><ThemeSwitcher /></div>
            <div className="flex gap-2 pt-1">
              <Button asChild variant="outline" className="flex-1"><Link href="/login" onClick={() => setOpen(false)}>{t("ui_login")}</Link></Button>
              <Button asChild variant="accent" className="flex-1"><Link href="/signup" onClick={() => setOpen(false)}>{t("ui_start")}</Link></Button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
