import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { ProfileForm } from "@/components/profile/profile-form";
import { skipOnboardingAction } from "./actions";

export const metadata: Metadata = { title: "Welcome" };

export default async function Page() {
  const { profile } = await requireUser();
  if (!profile) {
    return <main className="p-6">Your profile was not found. Make sure the Module 2 database migration has been run.</main>;
  }
  if (profile.onboarding_completed && profile.terms_accepted_at) redirect("/dashboard");
  const needsConsent = !profile.terms_accepted_at;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold text-primary">Tell us about you</h1>
      <p className="mt-2 text-muted-foreground">
        Only your name is required. Everything else is optional and helps tailor advice to you. All amounts are in rupees.
      </p>
      <div className="mt-6 rounded-2xl border border-border p-6">
        <ProfileForm profile={profile} mode="onboarding" needsConsent={needsConsent} />
      </div>
      {!needsConsent && (
        <form action={skipOnboardingAction} className="mt-4 text-center">
          <button className="text-sm text-muted-foreground underline">Skip for now</button>
        </form>
      )}
    </main>
  );
}
