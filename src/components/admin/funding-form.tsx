"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { saveSourceAction } from "@/app/admin/funding-sources/actions";
import { FUNDING_TYPE_VALUES, FUNDING_TYPE_LABELS, type FundingSource } from "@/lib/funding/matching";
import { INDIAN_STATES, INDUSTRIES, STAGES } from "@/config/india";
import type { ActionState } from "@/types";

const inp = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

function Group({ legend, name, options, checked, hint }: {
  legend: string; name: string; options: { value: string; label: string }[]; checked: string[]; hint: string;
}) {
  return (
    <fieldset className="rounded-lg border border-border p-3">
      <legend className="px-1 text-xs font-medium">{legend}</legend>
      <p className="mb-2 text-xs text-muted-foreground">{hint}</p>
      <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o.value} defaultChecked={checked.includes(o.value)} />{o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FundingForm({ source }: { source: FundingSource | null }) {
  const [state, action] = useActionState(saveSourceAction, {} as ActionState);
  const s = source;
  return (
    <form action={action} className="space-y-4 rounded-2xl border border-border bg-background p-5">
      <h2 className="text-lg font-semibold text-primary">{s ? "Edit listing" : "Add a listing"}</h2>
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
        Enter only what an official source states (a government portal or the organization&apos;s own website). Do not copy from news, social media or third-party lists.
        If the official page does not publish an amount or deadline, leave it blank. Never guess.
      </p>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="organization" className="mb-1 block text-xs font-medium">Organization *</label><input id="organization" name="organization" className={inp} defaultValue={s?.organization ?? ""} maxLength={200} required /></div>
        <div><label htmlFor="name" className="mb-1 block text-xs font-medium">Opportunity name *</label><input id="name" name="name" className={inp} defaultValue={s?.name ?? ""} maxLength={200} required /></div>
        <div>
          <label htmlFor="funding_type" className="mb-1 block text-xs font-medium">Funding type *</label>
          <select id="funding_type" name="funding_type" className={inp + " h-10"} defaultValue={s?.funding_type ?? ""} required>
            <option value="" disabled>Choose…</option>
            {FUNDING_TYPE_VALUES.map((t) => (<option key={t} value={t}>{FUNDING_TYPE_LABELS[t]}</option>))}
          </select>
        </div>
        <div><label htmlFor="deadline" className="mb-1 block text-xs font-medium">Application deadline (if any)</label><input id="deadline" name="deadline" type="date" className={inp} defaultValue={s?.deadline ?? ""} /></div>
        <div><label htmlFor="min_amount_inr" className="mb-1 block text-xs font-medium">Minimum amount (₹), only if officially published</label><input id="min_amount_inr" name="min_amount_inr" type="number" min={0} step="any" className={inp} defaultValue={s?.min_amount_inr ?? ""} /></div>
        <div><label htmlFor="max_amount_inr" className="mb-1 block text-xs font-medium">Maximum amount (₹), only if officially published</label><input id="max_amount_inr" name="max_amount_inr" type="number" min={0} step="any" className={inp} defaultValue={s?.max_amount_inr ?? ""} /></div>
        <div><label htmlFor="website_url" className="mb-1 block text-xs font-medium">Official website *</label><input id="website_url" name="website_url" type="url" className={inp} defaultValue={s?.website_url ?? ""} required placeholder="https://" /></div>
        <div><label htmlFor="application_url" className="mb-1 block text-xs font-medium">Application link</label><input id="application_url" name="application_url" type="url" className={inp} defaultValue={s?.application_url ?? ""} placeholder="https://" /></div>
      </div>
      <div>
        <label htmlFor="eligibility" className="mb-1 block text-xs font-medium">Eligibility requirements * (as the official source states them)</label>
        <textarea id="eligibility" name="eligibility" rows={4} maxLength={3000} className={inp} defaultValue={s?.eligibility ?? ""} required />
      </div>
      <div>
        <label htmlFor="geographic_notes" className="mb-1 block text-xs font-medium">Geographic restrictions or notes</label>
        <textarea id="geographic_notes" name="geographic_notes" rows={2} maxLength={1000} className={inp} defaultValue={s?.geographic_notes ?? ""} />
      </div>
      <Group legend="Startup stages" name="stages" options={STAGES} checked={s?.stages ?? []} hint="Tick the stages the listing is for. Leave all unticked if there is no stage restriction." />
      <Group legend="Industries" name="industries" options={INDUSTRIES.map((x) => ({ value: x, label: x }))} checked={s?.industries ?? []} hint="Leave all unticked if the listing is open to every industry." />
      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-xs font-medium">States and union territories (leave all unticked for all of India)</summary>
        <div className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {INDIAN_STATES.map((x) => (
            <label key={x} className="flex items-center gap-2 text-sm"><input type="checkbox" name="states" value={x} defaultChecked={s?.states.includes(x)} />{x}</label>
          ))}
        </div>
      </details>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="source_name" className="mb-1 block text-xs font-medium">Official source name (needed to verify)</label><input id="source_name" name="source_name" className={inp} defaultValue={s?.source_name ?? ""} maxLength={200} placeholder="e.g. the portal or page title" /></div>
        <div><label htmlFor="source_url" className="mb-1 block text-xs font-medium">Official source link (needed to verify)</label><input id="source_url" name="source_url" type="url" className={inp} defaultValue={s?.source_url ?? ""} placeholder="https://" /></div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" className="mt-1" />
        <span>I checked every detail above against the official source link on today&apos;s date.</span>
      </label>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="draft" variant="outline">Save as draft (hidden from users)</Button>
        <Button type="submit" name="intent" value="verify" variant="accent">Save and mark verified (visible to users)</Button>
        {s && <Button asChild variant="ghost"><Link href="/admin/funding-sources">Cancel</Link></Button>}
      </div>
      {s && <p className="text-xs text-muted-foreground">Saving as draft hides a verified listing until you verify it again.</p>}
    </form>
  );
}
