import Link from "next/link";
import { Button } from "@/components/ui/button";

export function CtaSection() {
  return (
    <section className="bg-primary py-16 text-center text-primary-foreground">
      <div className="mx-auto max-w-2xl px-4">
        <h2 className="text-3xl font-bold tracking-tight">Ready to turn your idea into a plan?</h2>
        <p className="mt-3 text-white/70">Create a free account and start your first interview.</p>
        <Button asChild variant="accent" size="lg" className="mt-8">
          <Link href="/signup">Build My Startup</Link>
        </Button>
      </div>
    </section>
  );
}
