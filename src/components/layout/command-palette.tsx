"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import type { NavItem } from "./dashboard-nav";
import { cn } from "@/lib/utils";

export function CommandPalette({ items }: { items: NavItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const list = useMemo(() => items.filter((x) => x.label.toLowerCase().includes(q.trim().toLowerCase())), [items, q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setQ(""); setI(0); setOpen((o) => !o); }
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);

  function go(href: string) { setOpen(false); router.push(href); }
  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setI((n) => Math.min(n + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setI((n) => Math.max(n - 1, 0)); }
    else if (e.key === "Enter" && list[i]) go(list[i].href);
  }

  return (
    <>
      <button type="button" onClick={() => { setQ(""); setI(0); setOpen(true); }} aria-label="Search pages (Control K)"
        className="fixed bottom-4 right-4 z-30 hidden items-center gap-2 rounded-full border border-border bg-background px-3 py-2 text-xs text-muted-foreground shadow-lg transition-colors hover:text-primary lg:flex">
        <Search className="h-3.5 w-3.5" />Search <kbd className="rounded border border-border px-1">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[15vh]" role="dialog" aria-modal="true" aria-label="Search pages">
          <button type="button" aria-label="Close search" className="absolute inset-0 bg-primary/40" onClick={() => setOpen(false)} />
          <div className="animate-fade-up relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
            <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={onInputKey} placeholder="Go to a page…"
              aria-label="Search pages" className="w-full border-b border-border bg-background px-4 py-3 text-sm outline-none" />
            <ul role="listbox" className="max-h-72 overflow-y-auto p-2">
              {list.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">No pages found.</li>}
              {list.map((x, n) => (
                <li key={x.href} role="option" aria-selected={n === i} onClick={() => go(x.href)} onMouseEnter={() => setI(n)}
                  className={cn("flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm", n === i ? "bg-primary text-primary-foreground" : "text-primary")}>
                  <span>{x.label}</span>{x.group && <span className="text-xs opacity-70">{x.group}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
