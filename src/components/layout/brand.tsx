import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ name, href = "/", light, className }: { name: string; href?: string; light?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-bold tracking-tight", light ? "text-white" : "text-primary", className)}>
      <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-lg bg-linear-to-br from-accent to-[#1e3a8a] text-sm font-bold text-white shadow-sm">
        {name.trim().charAt(0).toUpperCase() || "B"}
      </span>
      <span className="text-lg">{name}</span>
    </Link>
  );
}
