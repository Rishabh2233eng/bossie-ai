import Link from "next/link";
import { Button } from "@/components/ui/button";

export function CtaSection() {
  return (
    <section className="px-4 py-20">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-linear-to-br from-hero-start via-hero-mid to-hero-end px-6 py-20 text-center text-white shadow-2xl">
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
        <div aria-hidden className="animate-blob pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-accent/40 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">Your idea has waited long enough. Start in the next 24 hours.</h2>
          <p className="mt-4 text-white/80">Create a free account, build your plan, and be ready to reach funders by tomorrow.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild variant="accent" size="lg"><Link href="/signup">Start My Startup</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/readiness">Check my readiness first</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
