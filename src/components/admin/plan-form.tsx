"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { updatePlanAction } from "@/app/admin/actions";
import type { ActionState } from "@/types";

const inp = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export type PlanRow = {
  code: string; name: string; tagline: string; price_inr: number; active: boolean;
  max_ideas: number; ai_messages_per_day: number; reports_per_day: number; feature_list: string[];
};

export function PlanForm({ plan }: { plan: PlanRow }) {
  const [state, action, pending] = useActionState(updatePlanAction, {} as ActionState);
  const free = plan.code === "free";
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-border bg-background p-4">
      <input type="hidden" name="code" value={plan.code} />
      <h3 className="font-semibold text-primary">{plan.name} <span className="text-xs font-normal text-muted-foreground">({plan.code})</span></h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div><label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-name"}>Name</label><input id={plan.code + "-name"} name="name" className={inp} defaultValue={plan.name} maxLength={50} required /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-price"}>Price per month (₹)</label><input id={plan.code + "-price"} name="price_inr" type="number" min={0} step={1} className={inp} defaultValue={plan.price_inr} readOnly={free} required /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-ideas"}>Active ideas allowed</label><input id={plan.code + "-ideas"} name="max_ideas" type="number" min={1} step={1} className={inp} defaultValue={plan.max_ideas} required /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-ai"}>AI messages per day</label><input id={plan.code + "-ai"} name="ai_messages_per_day" type="number" min={1} step={1} className={inp} defaultValue={plan.ai_messages_per_day} required /></div>
        <div><label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-rep"}>Reports per day</label><input id={plan.code + "-rep"} name="reports_per_day" type="number" min={1} step={1} className={inp} defaultValue={plan.reports_per_day} required /></div>
        <div className="sm:col-span-2"><label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-tag"}>Tagline</label><input id={plan.code + "-tag"} name="tagline" className={inp} defaultValue={plan.tagline} maxLength={150} /></div>
        <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="active" defaultChecked={plan.active} disabled={free} />Active (shown to customers)</label>
        {free && <input type="hidden" name="active" value="on" />}
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium" htmlFor={plan.code + "-feat"}>Feature list shown to customers (one per line, up to 10)</label>
        <textarea id={plan.code + "-feat"} name="feature_list" rows={5} className={inp} defaultValue={plan.feature_list.join("\n")} />
        <p className="mt-1 text-xs text-muted-foreground">Keep these lines consistent with the limits above. They are not generated automatically. Which features a plan unlocks is fixed in the code.</p>
      </div>
      <FormMessage error={state.error} success={state.success} />
      <Button type="submit" variant="accent" disabled={pending}>{pending ? "Saving…" : "Save plan"}</Button>
    </form>
  );
}
