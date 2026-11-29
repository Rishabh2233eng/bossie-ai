import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPreview } from "./dashboard-preview";

export function Hero() {
  return (
    <section className="bg-linear-to-br from-primary via-[#102a5c] to-[#1e3a8a] text-primary-foreground">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">
            Your Business Idea Deserves More Than Just a Plan.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-white/75">
            Meet your AI startup partner. Validate your idea, build your business strategy, create your brand, and discover funding opportunities — all in one place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg">
              <Link href="/signup">Build My Startup <ArrowRight className="h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">
              <Link href="/how-it-works">See How It Works</Link>
            </Button>
          </div>
        </div>
        <DashboardPreview />
      </div>
    </section>
  );
}
