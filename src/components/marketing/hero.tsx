import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPreview } from "./dashboard-preview";

const chips = ["Free to start", "Built for India, in ₹", "Estimates, never promises"];

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-linear-to-br from-primary via-[#102a5c] to-[#1e3a8a] text-primary-foreground">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 left-0 h-80 w-80 rounded-full bg-sky-400/10 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 md:grid-cols-2 md:py-28">
        <div className="animate-fade-up">
          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight md:text-5xl lg:text-6xl">
            Your Business Idea Deserves More Than Just a Plan.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/75">
            Meet your AI startup partner. Validate your idea, build your business strategy, create your brand, and discover funding opportunities — all in one place.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/signup">Build My Startup <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
              <Link href="/how-it-works">See How It Works</Link>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/70">
            {chips.map((c) => (<li key={c} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-sky-300" />{c}</li>))}
          </ul>
        </div>
        <div className="animate-fade-up [animation-delay:120ms]"><DashboardPreview /></div>
      </div>
    </section>
  );
}
