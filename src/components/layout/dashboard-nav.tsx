"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLinks({ items, orientation }: {
  items: { href: string; label: string }[]; orientation: "vertical" | "horizontal";
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Sidebar" className={cn("flex gap-1", orientation === "vertical" ? "flex-col" : "overflow-x-auto")}>
      {items.map((i) => {
        const active = i.href === items[0].href ? pathname === i.href : pathname.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href}
            className={cn("whitespace-nowrap rounded-lg px-3 py-2 text-sm",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
