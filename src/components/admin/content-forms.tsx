"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { saveFaqAction, saveAboutAction, resetContentAction } from "@/app/admin/actions";
import { MAX_FAQS } from "@/lib/validation/admin";
import type { ActionState } from "@/types";

const inp = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

function ResetButton({ contentKey, show }: { contentKey: "faq" | "about"; show: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  if (!show) return <p className="text-xs text-muted-foreground">Showing the default text. Save to customise it.</p>;
  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" variant="outline" disabled={pending}
        onClick={() => { if (window.confirm("Reset to the default text? Your custom text will be removed.")) start(async () => { const r = await resetContentAction(contentKey); setMsg(r.error ?? r.message ?? ""); router.refresh(); }); }}>
        Reset to default
      </Button>
      {msg && <span role="status" className="text-xs text-muted-foreground">{msg}</span>}
    </span>
  );
}

export function FaqForm({ items, stored }: { items: { q: string; a: string }[]; stored: boolean }) {
  const [state, action, pending] = useActionState(saveFaqAction, {} as ActionState);
  const rows = Array.from({ length: MAX_FAQS }, (_, i) => items[i] ?? { q: "", a: "" });
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-background p-5">
      <h2 className="text-lg font-semibold text-primary">FAQ</h2>
      <p className="text-xs text-muted-foreground">Shown on the home and pricing pages. Leave a row empty to remove it. Plain text only.</p>
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-2">
          <input name={"q" + i} className={inp} defaultValue={r.q} maxLength={200} placeholder={"Question " + (i + 1)} aria-label={"Question " + (i + 1)} />
          <textarea name={"a" + i} className={inp} rows={2} defaultValue={r.a} maxLength={1000} placeholder="Answer" aria-label={"Answer " + (i + 1)} />
        </div>
      ))}
      <FormMessage error={state.error} success={state.success} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="accent" disabled={pending}>{pending ? "Saving…" : "Save FAQ"}</Button>
        <ResetButton contentKey="faq" show={stored} />
      </div>
    </form>
  );
}

export function AboutForm({ paragraphs, stored }: { paragraphs: string[]; stored: boolean }) {
  const [state, action, pending] = useActionState(saveAboutAction, {} as ActionState);
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-background p-5">
      <h2 className="text-lg font-semibold text-primary">About page</h2>
      <p className="text-xs text-muted-foreground">Separate paragraphs with a blank line (up to 8 paragraphs). Plain text only.</p>
      <textarea name="about" className={inp} rows={9} defaultValue={paragraphs.join("\n\n")} aria-label="About page text" />
      <FormMessage error={state.error} success={state.success} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="accent" disabled={pending}>{pending ? "Saving…" : "Save About text"}</Button>
        <ResetButton contentKey="about" show={stored} />
      </div>
    </form>
  );
}
