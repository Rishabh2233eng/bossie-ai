import Link from "next/link";
import { Button } from "@/components/ui/button";

export function CtaSection() {
  return (
    <section className="px-4 py-16">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-linear-to-br from-primary via-[#102a5c] to-[#1e3a8a] px-6 py-14 text-center text-primary-foreground shadow-xl">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/30 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Ready to turn your idea into a plan?</h2>
          <p className="mt-3 text-white/70">Create a free account and start your first interview.</p>
          <Button asChild variant="accent" size="lg" className="mt-8">
            <Link href="/signup">Build My Startup</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
