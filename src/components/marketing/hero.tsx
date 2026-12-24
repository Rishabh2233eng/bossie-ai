import Link from "next/link";
import { ArrowRight, Check, Send, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPreview } from "./dashboard-preview";
import { CountUp } from "./count-up";

const chips = ["Free to start", "Built for India, in ₹", "Funding and investor outreach included"];
const stats = [
  { n: 18, l: "section business analysis" }, { n: 12, l: "slide pitch deck" },
  { n: 3, l: "financial scenarios" }, { n: 9, l: "types of funding covered" },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-linear-to-b from-accent-soft to-transparent">
      <div aria-hidden className="bg-grid-soft pointer-events-none absolute inset-0" />
      <div aria-hidden className="animate-blob pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-10 pt-14 md:grid-cols-2 md:pt-20">
        <div className="animate-fade-up">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-accent shadow-sm">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />The AI startup partner for India
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-primary md:text-6xl">
            Start Your Business or Startup in <span className="text-gradient">Just 24 Hours</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            From a rough idea to a business plan, brand, financial model and pitch deck. Then find funding programmes and reach investors, all in one place.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg"><Link href="/signup">Start My Startup <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/readiness">Check my readiness</Link></Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {chips.map((c) => (<li key={c} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-accent" />{c}</li>))}
          </ul>
          <p className="mt-4 max-w-xl text-xs text-muted-foreground">The AI does the groundwork in hours. Company registration, licences and funding decisions depend on others and take longer, and results are never guaranteed.</p>
        </div>
        <div className="animate-fade-up relative [animation-delay:140ms]">
          <div className="md:[transform:perspective(1400px)_rotateY(-6deg)_rotateX(2deg)]"><DashboardPreview /></div>
          <div className="animate-float absolute -left-3 top-8 hidden items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-primary shadow-xl md:flex"><Landmark className="h-4 w-4 text-accent" />Funding programme matched</div>
          <div className="animate-float absolute -right-2 bottom-16 hidden items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-primary shadow-xl [animation-delay:1.5s] md:flex"><Send className="h-4 w-4 text-accent" />Investor email drafted</div>
        </div>
      </div>
      <dl className="relative mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pb-16 pt-8 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.l} className="rounded-2xl border border-border bg-background p-4 shadow-[var(--shadow-card)]">
            <dd className="text-3xl font-extrabold text-primary"><CountUp to={s.n} /></dd>
            <dt className="text-xs text-muted-foreground">{s.l}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
