"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, SelectField, FormMessage } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveProfileAction } from "@/app/onboarding/actions";
import { INDIAN_STATES, INDUSTRIES, LANGUAGES, EXPERIENCE, STAGES } from "@/config/india";
import type { ActionState, Profile } from "@/types";

const toOpts = (a: string[]) => a.map((v) => ({ value: v, label: v }));

export function ProfileForm({
  profile, mode, needsConsent,
}: { profile: Profile | null; mode: "onboarding" | "settings"; needsConsent: boolean }) {
  const [state, action] = useActionState(saveProfileAction, {} as ActionState);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      <Field label="Full name" name="full_name" required defaultValue={profile?.full_name ?? ""} autoComplete="name" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country" name="country_display" value="India" readOnly disabled />
        <SelectField label="State" name="state" options={toOpts(INDIAN_STATES)} defaultValue={profile?.state} />
        <Field label="City" name="city" defaultValue={profile?.city ?? ""} />
        <SelectField label="Preferred language" name="preferred_language" options={LANGUAGES}
          defaultValue={profile?.preferred_language ?? "en"} placeholder="English" />
        <SelectField label="Entrepreneurial experience" name="experience_level" options={EXPERIENCE} defaultValue={profile?.experience_level} />
        <SelectField label="Business stage" name="business_stage" options={STAGES} defaultValue={profile?.business_stage} />
        <Field label="Approximate startup budget (₹)" name="budget_inr" type="number" min={0} step={1000}
          defaultValue={profile?.budget_inr ?? ""} />
        <SelectField label="Industry of interest" name="industry" options={toOpts(INDUSTRIES)} defaultValue={profile?.industry} />
      </div>
      {needsConsent && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>
            I agree to the <Link href="/terms" target="_blank" className="text-accent hover:underline">Terms</Link> and{" "}
            <Link href="/privacy" target="_blank" className="text-accent hover:underline">Privacy Policy</Link>.
          </span>
        </label>
      )}
      <FormMessage error={state.error} success={state.success} />
      <SubmitButton>{mode === "onboarding" ? "Save and continue" : "Save changes"}</SubmitButton>
    </form>
  );
}
