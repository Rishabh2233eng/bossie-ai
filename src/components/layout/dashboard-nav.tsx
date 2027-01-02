"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Lightbulb, MessageSquare, Search, FileText, Palette, Megaphone, Presentation,
  Calculator, ListChecks, Landmark, Folder, ShieldCheck, Settings, CreditCard, Users, Activity, Bug, Wrench,
  type LucideIcon,
} from "lucide-react";
import { useT } from "@/components/i18n/provider";
import { navKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard, ideas: Lightbulb, interview: MessageSquare, analysis: Search, plan: FileText,
  branding: Palette, marketing: Megaphone, deck: Presentation, financials: Calculator, tasks: ListChecks,
  funding: Landmark, documents: Folder, privacy: ShieldCheck, settings: Settings, billing: CreditCard,
  users: Users, usage: Activity, errors: Bug, content: FileText, system: Wrench,
};

export type NavItem = { href: string; label: string; icon?: string; group?: string };

export function NavLinks({ items, onNavigate }: { items: NavItem[]; orientation?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useT();
  let lastGroup = "";
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {items.map((i, idx) => {
        const active = idx === 0 ? pathname === i.href : pathname === i.href || pathname.startsWith(i.href + "/");
        const Icon = (i.icon && ICONS[i.icon]) || FileText;
        const showGroup = Boolean(i.group) && i.group !== lastGroup;
        lastGroup = i.group ?? lastGroup;
        const translate = i.href.startsWith("/dashboard");
        return (
          <div key={i.href}>
            {showGroup && <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{translate ? t("group_" + (i.group ?? "").toLowerCase(), undefined, i.group) : i.group}</p>}
            <Link
              href={i.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                active ? "bg-linear-to-r from-accent to-hero-end text-white shadow-md shadow-accent/20" : "text-muted-foreground hover:bg-muted hover:text-primary"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-white" : "text-slate-400 group-hover:text-accent")} />
              <span className="truncate">{translate ? t(navKey(i.label), undefined, i.label) : i.label}</span>
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
