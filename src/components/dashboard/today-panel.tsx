import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TodayPanel(p: { title: string; body: string; href: string; cta: string; overdue: number; dueToday: number; percent: number }) {
  const chip = "rounded-full border px-3 py-1 text-xs font-medium ";
  return (
    <section aria-label="Today" className="relative overflow-hidden rounded-3xl bg-linear-to-br from-hero-start via-hero-mid to-hero-end p-6 text-white shadow-lg">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
      <div className="relative grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-white/80"><Sparkles className="h-3.5 w-3.5" />Today</p>
          <h2 className="mt-2 text-2xl font-extrabold">{p.title}</h2>
          <p className="mt-1 max-w-xl text-sm text-white/85">{p.body}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className={chip + "border-white/25 bg-white/15"}>{p.percent}% complete</span>
            <span className={chip + "border-white/25 bg-white/15"}>{p.dueToday} due today</span>
            <span className={chip + (p.overdue > 0 ? "border-red-200/60 bg-red-500/40" : "border-white/25 bg-white/15")}>{p.overdue} overdue</span>
          </div>
        </div>
        <Button asChild variant="accent" size="lg" className="from-white to-white text-hero-start shadow-xl"><Link href={p.href}>{p.cta}</Link></Button>
      </div>
    </section>
  );
}
