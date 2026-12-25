"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { saveItemAction, seedDraftsAction, archiveItemAction, deleteItemAction } from "@/app/admin/compliance/actions";
import type { ActionState } from "@/types";

export type ComplianceRow = {
  id: string; title: string; description: string | null; authority: string | null; applies_to: string | null;
  source_url: string | null; sort_order: number; status: string; last_verified_at: string | null;
};
const inp = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40";

export function ItemForm({ item }: { item: ComplianceRow | null }) {
  const [state, action] = useActionState(saveItemAction, {} as ActionState);
  const s = item;
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-background p-5">
      <h2 className="text-lg font-semibold text-primary">{s ? "Edit item" : "Add an item"}</h2>
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">Write only what the official source says, and paste that source. Users only see verified items. Say clearly who it applies to. Never guess fees, thresholds or deadlines.</p>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="ci-title" className="mb-1 block text-xs font-medium">Title *</label><input id="ci-title" name="title" className={inp} defaultValue={s?.title ?? ""} maxLength={150} required /></div>
        <div><label htmlFor="ci-auth" className="mb-1 block text-xs font-medium">Authority or department</label><input id="ci-auth" name="authority" className={inp} defaultValue={s?.authority ?? ""} maxLength={150} /></div>
        <div><label htmlFor="ci-app" className="mb-1 block text-xs font-medium">Who it applies to</label><input id="ci-app" name="applies_to" className={inp} defaultValue={s?.applies_to ?? ""} maxLength={300} /></div>
        <div><label htmlFor="ci-ord" className="mb-1 block text-xs font-medium">Order (lower shows first)</label><input id="ci-ord" name="sort_order" type="number" min={0} max={1000} className={inp} defaultValue={s?.sort_order ?? 100} /></div>
      </div>
      <div><label htmlFor="ci-desc" className="mb-1 block text-xs font-medium">Description (needed to verify)</label><textarea id="ci-desc" name="description" rows={4} maxLength={1500} className={inp} defaultValue={s?.description ?? ""} /></div>
      <div><label htmlFor="ci-src" className="mb-1 block text-xs font-medium">Official source link (needed to verify)</label><input id="ci-src" name="source_url" type="url" className={inp} defaultValue={s?.source_url ?? ""} placeholder="https://" /></div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" className="mt-1" /><span>I checked every detail against the official source today.</span></label>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="draft" variant="outline">Save as draft (hidden)</Button>
        <Button type="submit" name="intent" value="verify" variant="accent">Save and verify (visible)</Button>
        {s && <Button asChild variant="ghost"><Link href="/admin/compliance">Cancel</Link></Button>}
      </div>
    </form>
  );
}

export function SeedButton() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => { const r = await seedDraftsAction(); setMsg(r.error ? { ok: false, t: r.error } : { ok: true, t: r.message ?? "Done." }); router.refresh(); })}>
        Add common registration titles as drafts
      </Button>
      {msg && <p role="status" className={"text-xs " + (msg.ok ? "text-green-700" : "text-red-700")}>{msg.t}</p>}
    </div>
  );
}

export function RowActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string }>) => { setError(""); start(async () => { const r = await fn(); if (r.error) setError(r.error); router.refresh(); }); };
  return (
    <span className="flex flex-wrap items-center gap-1">
      {status !== "archived" && <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => archiveItemAction(id))}>Archive</Button>}
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (window.confirm("Delete this item permanently?")) run(() => deleteItemAction(id)); }}>Delete</Button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
