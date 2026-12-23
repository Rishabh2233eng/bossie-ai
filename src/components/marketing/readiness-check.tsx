"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QUESTIONS, CATS, score, type Answer, type Cat } from "@/lib/readiness";
import { cn } from "@/lib/utils";

const KEY = "readiness-last";
const OPTIONS: { v: Answer; label: string }[] = [{ v: 2, label: "Yes" }, { v: 1, label: "Partly" }, { v: 0, label: "Not yet" }];
const R = 54;
const C = 2 * Math.PI * R;

export function ReadinessCheck() {
  const [i, setI] = useState(0);
  const [a, setA] = useState<(Answer | null)[]>(() => QUESTIONS.map(() => null));
  const [shown, setShown] = useState(false);
  const [last, setLast] = useState<{ score: number; at: string } | null>(null);
  const done = i >= QUESTIONS.length;
  const res = done ? score(a) : null;
  const total = res?.total ?? 0;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const j = JSON.parse(raw); if (typeof j.score === "number" && typeof j.at === "string") setLast(j); }
    } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    if (!done) { setShown(false); return; }
    const t = setTimeout(() => setShown(true), 80);
    try { localStorage.setItem(KEY, JSON.stringify({ score: total, at: new Date().toISOString() })); } catch { /* ignore */ }
    return () => clearTimeout(t);
  }, [done, total]);

  function pick(v: Answer) { setA((s) => s.map((x, j) => (j === i ? v : x))); setI((n) => n + 1); }
  function restart() { setA(QUESTIONS.map(() => null)); setI(0); }
  const card = "mx-auto max-w-2xl rounded-3xl border border-border bg-background p-6 shadow-[var(--shadow-card)] md:p-8";

  if (res) {
    return (
      <div className={card}>
        <div className="flex flex-col items-center gap-6 md:flex-row">
          <div className="relative h-40 w-40 shrink-0">
            <svg viewBox="0 0 140 140" className="h-40 w-40 -rotate-90" aria-hidden>
              <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" style={{ stopColor: "var(--accent-text)" }} /><stop offset="100%" style={{ stopColor: "var(--hero-end)" }} /></linearGradient></defs>
              <circle cx="70" cy="70" r={R} fill="none" stroke="var(--border)" strokeWidth="12" />
              <circle cx="70" cy="70" r={R} fill="none" stroke="url(#rg)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C}
                strokeDashoffset={shown ? C * (1 - total / 100) : C} style={{ transition: "stroke-dashoffset 1.2s ease-out" }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-4xl font-extrabold text-primary">{total}%</span><span className="text-xs text-muted-foreground">ready</span></div>
          </div>
          <div className="w-full space-y-3" role="status" aria-live="polite">
            <p className="text-xl font-bold text-primary">{res.level}</p>
            {(Object.keys(CATS) as Cat[]).map((c) => (
              <div key={c}>
                <div className="mb-1 flex justify-between text-xs"><span className="text-primary">{CATS[c]}</span><span className="text-muted-foreground">{res.cats[c]}%</span></div>
                <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-linear-to-r from-accent to-hero-end" style={{ width: shown ? res.cats[c] + "%" : "0%", transition: "width 1s ease-out" }} /></div>
              </div>
            ))}
          </div>
        </div>
        {res.priorities.length > 0 && (
          <div className="mt-6 space-y-2">
            <p className="text-sm font-semibold text-primary">Your top priorities</p>
            <ul className="space-y-2">
              {res.priorities.map((q) => (
                <li key={q.id} className="rounded-xl border border-border bg-muted/60 p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-accent">{CATS[q.cat]}</p>
                  <p className="mt-0.5 text-primary">{q.q}</p>
                  <p className="mt-1 text-muted-foreground">{q.tip}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button asChild variant="accent"><Link href="/signup">Work on these with Bossie AI</Link></Button>
          <Button variant="outline" onClick={restart}><RotateCcw className="h-4 w-4" />Retake</Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">A quick self-check based on your own answers, not an assessment of your business. Your answers stay in your browser.</p>
      </div>
    );
  }

  const q = QUESTIONS[i];
  return (
    <div className={card}>
      <div className="mb-5 flex items-center justify-between text-xs text-muted-foreground">
        <span>Question {i + 1} of {QUESTIONS.length}</span><span className="font-semibold text-accent">{CATS[q.cat]}</span>
      </div>
      <div className="mb-6 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-linear-to-r from-accent to-hero-end transition-all duration-300" style={{ width: (i / QUESTIONS.length) * 100 + "%" }} /></div>
      <h3 key={q.id} className="animate-fade-up min-h-[3.5rem] text-xl font-bold text-primary md:text-2xl">{q.q}</h3>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {OPTIONS.map((o) => (
          <button key={o.v} type="button" onClick={() => pick(o.v)} aria-pressed={a[i] === o.v}
            className={cn("rounded-2xl border px-4 py-4 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-lg", a[i] === o.v ? "border-accent bg-accent-soft text-primary" : "border-border bg-background text-primary")}>
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between text-sm">
        <button type="button" disabled={i === 0} onClick={() => setI((n) => n - 1)} className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary disabled:opacity-40"><ArrowLeft className="h-4 w-4" />Back</button>
        {last && i === 0 && <span className="text-xs text-muted-foreground">Last score: {last.score}% on {new Date(last.at).toLocaleDateString("en-IN")}</span>}
      </div>
    </div>
  );
}
