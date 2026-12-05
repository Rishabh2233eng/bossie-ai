import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { ProfileForm } from "@/components/profile/profile-form";

export const metadata: Metadata = { title: "Settings" };

export default async function Page() {
  const { profile, user } = await requireUser();
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-primary">Settings</h1>
      <div className="rounded-2xl border border-border bg-background p-6">
        <p className="mb-4 text-sm text-muted-foreground">Signed in as {user.email}</p>
        <ProfileForm profile={profile} mode="settings" needsConsent={!profile?.terms_accepted_at} />
      </div>
      <p className="text-xs text-muted-foreground">
        Data export and account deletion requests will be added in the privacy module.
      </p>
    </div>
  );
}
