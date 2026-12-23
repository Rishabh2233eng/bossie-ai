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
    <section className="relative overflow-hidden bg-linear-to-br from-hero-start via-hero-mid to-hero-end text-white">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
      <div aria-hidden className="animate-blob pointer-events-none absolute -right-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-accent/40 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-10 h-80 w-80 rounded-full bg-fuchsia-500/15 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-10 pt-16 md:grid-cols-2 md:pt-24">
        <div className="animate-fade-up">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-sky-100 backdrop-blur">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />The AI startup partner for India
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
            Start Your Business or Startup in <span className="text-gradient">Just 24 Hours</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/80">
            From a rough idea to a business plan, brand, financial model and pitch deck. Then find funding programmes and reach investors, all in one place.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg"><Link href="/signup">Start My Startup <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/readiness">Check my readiness</Link></Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
            {chips.map((c) => (<li key={c} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-sky-300" />{c}</li>))}
          </ul>
          <p className="mt-4 max-w-xl text-xs text-white/65">The AI does the groundwork in hours. Company registration, licences and funding decisions depend on others and take longer, and results are never guaranteed.</p>
        </div>
        <div className="animate-fade-up relative [animation-delay:140ms]">
          <div className="md:[transform:perspective(1400px)_rotateY(-7deg)_rotateX(2deg)]"><DashboardPreview /></div>
          <div className="animate-float absolute -left-3 top-8 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-primary shadow-xl md:flex"><Landmark className="h-4 w-4 text-accent" />Funding programme matched</div>
          <div className="animate-float absolute -right-2 bottom-16 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-primary shadow-xl [animation-delay:1.5s] md:flex"><Send className="h-4 w-4 text-accent" />Investor email drafted</div>
        </div>
      </div>
      <dl className="relative mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pb-20 pt-8 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.l} className="rounded-2xl border border-white/15 bg-white/5 p-4 backdrop-blur">
            <dd className="text-3xl font-extrabold"><CountUp to={s.n} /></dd>
            <dt className="text-xs text-white/75">{s.l}</dt>
          </div>
        ))}
      </dl>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-[var(--page)] to-transparent" />
    </section>
  );
}
