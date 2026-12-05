"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateDeckAction } from "@/lib/toolkit/actions";
import type { Slide, Fig } from "@/lib/toolkit/toolkit";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function DeckEditor({ deckId, initial, figures }: { deckId: string; initial: Slide[]; figures: Fig[] | null }) {
  const [slides, setSlides] = useState(() => initial.map((s) => ({ key: s.key, title: s.title, text: s.bullets.join("\n") })));
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function set(i: number, patch: Partial<{ title: string; text: string }>) {
    setSlides((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
    setDirty(true);
    setMsg(null);
  }

  function save() {
    setMsg(null);
    const payload = slides.map((s) => ({
      key: s.key,
      title: s.title.trim(),
      bullets: s.text.split("\n").map((x) => x.trim()).filter(Boolean),
    }));
    startTransition(async () => {
      const r = await updateDeckAction(deckId, payload);
      if (r.error) setMsg({ ok: false, text: r.error });
      else { setMsg({ ok: true, text: "Saved." }); setDirty(false); }
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Edit any slide, one bullet per line (up to 6 bullets). Downloads use the saved version, so save before you download.</p>
      {slides.map((s, i) => (
        <div key={s.key} className="space-y-2 rounded-2xl border border-border bg-background p-4">
          <p className="text-xs text-muted-foreground">Slide {i + 1}</p>
          <input className={field} value={s.title} maxLength={100} aria-label={"Slide " + (i + 1) + " title"}
            onChange={(e) => set(i, { title: e.target.value })} />
          <textarea className={field} rows={5} value={s.text} aria-label={"Slide " + (i + 1) + " bullets"}
            onChange={(e) => set(i, { text: e.target.value })} />
        </div>
      ))}
      {figures && (
        <div className="rounded-2xl border border-border bg-background p-4 text-sm">
          <p className="mb-1 font-medium text-primary">Key figures (added to the downloaded deck as an extra slide)</p>
          <p className="mb-2 text-xs text-muted-foreground">Calculated from your saved financial model. Update them on the Financials page, then generate a new deck.</p>
          <ul className="grid gap-1 sm:grid-cols-2">{figures.map((f) => (<li key={f.label}><span className="text-muted-foreground">{f.label}:</span> {f.value}</li>))}</ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="accent" disabled={pending || !dirty} onClick={save}>{pending ? "Saving…" : "Save changes"}</Button>
        {dirty && !msg && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
        {msg && <span role="status" className={cn("text-sm", msg.ok ? "text-green-700" : "text-red-700")}>{msg.text}</span>}
      </div>
    </div>
  );
}
