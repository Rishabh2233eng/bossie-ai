"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { BrandMark } from "./brand";
import { NavLinks, type NavItem } from "./dashboard-nav";
import { CommandPalette } from "./command-palette";

export function AppShell({
  items, brand, badge, homeHref, userSlot, children,
}: {
  items: NavItem[]; brand: string; badge?: string; homeHref: string; userSlot: React.ReactNode; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const header = (
    <div className="flex h-16 shrink-0 items-center justify-between px-5">
      <div className="flex items-center gap-2">
        <BrandMark name={brand} href={homeHref} />
        {badge && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">{badge}</span>}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-background lg:flex">
        {header}
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <NavLinks items={items} />
        </div>
        <div className="border-t border-border p-4">{userSlot}</div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <BrandMark name={brand} href={homeHref} />
          {badge && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">{badge}</span>}
        </div>
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}
          className="rounded-xl p-2 hover:bg-muted"><Menu className="h-5 w-5" /></button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-primary/40" onClick={() => setOpen(false)} />
          <div className="animate-fade-up absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-background shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <BrandMark name={brand} href={homeHref} />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-xl p-2 hover:bg-muted"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-4"><NavLinks items={items} onNavigate={() => setOpen(false)} /></div>
            <div className="border-t border-border p-4">{userSlot}</div>
          </div>
        </div>
      )}

      <CommandPalette items={items} />
      <main id="main" className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
