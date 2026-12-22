"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { BrandMark } from "./brand";
import { ThemeSwitcher } from "./theme-switcher";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <BrandMark name={siteConfig.name} />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {siteConfig.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted hover:text-primary",
                pathname === item.href ? "bg-muted font-medium text-primary" : "text-muted-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeSwitcher />
          <Button asChild variant="ghost"><Link href="/login">Log in</Link></Button>
          <Button asChild variant="accent"><Link href="/signup">Build My Startup</Link></Button>
        </div>

        <button
          className="rounded-xl p-2 hover:bg-muted md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="animate-fade-up border-t border-border bg-background px-4 pb-4 md:hidden">
          <nav className="flex flex-col py-2" aria-label="Mobile">
            {siteConfig.nav.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}
                className={cn("rounded-lg px-3 py-3 text-sm", pathname === item.href ? "bg-muted font-medium text-primary" : "text-muted-foreground")}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center justify-between py-2"><span className="text-sm text-muted-foreground">Theme</span><ThemeSwitcher /></div>
          <div className="flex gap-2 pt-2">
            <Button asChild variant="outline" className="flex-1"><Link href="/login" onClick={() => setOpen(false)}>Log in</Link></Button>
            <Button asChild variant="accent" className="flex-1"><Link href="/signup" onClick={() => setOpen(false)}>Build My Startup</Link></Button>
          </div>
        </div>
      )}
    </header>
  );
}
