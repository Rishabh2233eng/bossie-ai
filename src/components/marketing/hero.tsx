import Link from "next/link";
import { ArrowRight, Check, Send, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPreview } from "./dashboard-preview";

const chips = ["Free to start", "Built for India, in ₹", "Funding and investor outreach included"];

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-linear-to-br from-primary via-hero-mid to-hero-end text-primary-foreground">
      <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
      <div aria-hidden className="pointer-events-none absolute animate-blob -right-24 -top-24 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 left-0 h-80 w-80 rounded-full bg-violet-400/10 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 md:grid-cols-2 md:py-28">
        <div className="animate-fade-up">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-sky-100">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-400" />AI startup partner for India
          </p>
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight md:text-5xl lg:text-6xl">
            Start Your Business or Startup in <span className="text-gradient">Just 24 Hours</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/80">
            Go from idea to a business plan, brand, financial model and pitch deck. Then discover funding programmes and reach out to investors, all in one place.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg"><Link href="/signup">Start My Startup <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/how-it-works">See How It Works</Link></Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/75">
            {chips.map((c) => (<li key={c} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-sky-300" />{c}</li>))}
          </ul>
          <p className="mt-4 max-w-xl text-xs text-white/60">The AI does the groundwork in hours. Company registration, licences and funding decisions depend on others and take longer, and results are never guaranteed.</p>
        </div>
        <div className="animate-fade-up relative [animation-delay:120ms]">
          <DashboardPreview />
          <div className="animate-float absolute -left-3 top-8 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-primary shadow-xl md:flex"><Landmark className="h-4 w-4 text-accent" />Funding programme matched</div>
          <div className="animate-float absolute -right-2 bottom-16 hidden items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-primary shadow-xl [animation-delay:1.5s] md:flex"><Send className="h-4 w-4 text-accent" />Investor email drafted</div>
        </div>
      </div>
    </section>
  );
}
