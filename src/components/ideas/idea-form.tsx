"use client";

import { useActionState } from "react";
import { Field, FormMessage } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { createIdeaAction } from "@/app/dashboard/ideas/actions";
import type { ActionState } from "@/types";

export function IdeaForm() {
  const [state, action] = useActionState(createIdeaAction, {} as ActionState);
  return (
    <form action={action} className="space-y-4">
      <Field label="Idea title" name="title" required maxLength={200} placeholder="e.g. Healthy tiffin delivery" />
      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-medium">My business idea is…</label>
        <textarea
          id="description" name="description" required rows={5} maxLength={2000}
          placeholder="e.g. I want to start a healthy food delivery company for working professionals in Delhi."
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
      </div>
      <FormMessage error={state.error} />
      <SubmitButton>Save idea and start interview</SubmitButton>
    </form>
  );
}
