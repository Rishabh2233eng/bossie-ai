"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const qs = [
  { q: "Can you describe your ideal customer in one sentence?", tip: "The AI interview helps you pin down who your customer is." },
  { q: "Have you spoken to at least 5 possible customers?", tip: "Ask five people about the problem before you build anything." },
  { q: "Do you know roughly what it costs to get started?", tip: "The financial planner turns your costs into a 12-month estimate." },
  { q: "Do you know how you will earn money from each sale?", tip: "The business analysis suggests pricing and revenue streams to test." },
  { q: "Can you name your main competitors?", tip: "The analysis lists the kinds of competitors you should check." },
  { q: "Do you have a plan to win your first 10 customers?", tip: "The marketing toolkit drafts first-customer ideas and posts." },
];

export function ReadinessCheck() {
  const [a, setA] = useState<(boolean | null)[]>(qs.map(() => null));
  const done = a.every((x) => x !== null);
  const score = a.filter((x) => x === true).length;
  const level = score <= 2 ? "Early idea" : score <= 4 ? "Taking shape" : "Ready to plan your launch";
  const gaps = qs.filter((_, i) => a[i] === false);
  const set = (i: number, v: boolean) => setA((s) => s.map((x, j) => (j === i ? v : x)));

  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-border bg-background p-6 shadow-sm">
      {qs.map((x, i) => (
        <div key={x.q} className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-primary">{i + 1}. {x.q}</p>
          <div className="flex gap-2">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" aria-pressed={a[i] === v} onClick={() => set(i, v)}
                className={cn("rounded-lg border px-3 py-1 text-sm transition-colors", a[i] === v ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted")}>
                {v ? "Yes" : "Not yet"}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div role="status" aria-live="polite">
        {done && (
          <div className="space-y-2 rounded-xl bg-accent-soft p-4 text-sm">
            <p className="font-semibold text-primary">{score} of {qs.length}: {level}</p>
            {gaps.length > 0 && <ul className="list-disc space-y-1 pl-5 text-primary">{gaps.slice(0, 3).map((g) => (<li key={g.q}>{g.tip}</li>))}</ul>}
            <p className="text-xs text-muted-foreground">A quick self-check, not an assessment of your business.</p>
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="accent"><Link href="/signup">Start My Startup</Link></Button>
        {done && <Button variant="outline" onClick={() => setA(qs.map(() => null))}>Start over</Button>}
      </div>
    </div>
  );
}
