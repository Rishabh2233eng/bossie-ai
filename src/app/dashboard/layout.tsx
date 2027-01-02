import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { signOutAction } from "@/app/(auth)/actions";
import { AppShell } from "@/components/layout/app-shell";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { InstallButton } from "@/components/pwa/install-button";
import { Button } from "@/components/ui/button";
import { dashboardNav } from "@/config/nav";
import { siteConfig } from "@/config/site";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await requireUser();
  if (!profile || !profile.onboarding_completed || !profile.terms_accepted_at) redirect("/onboarding");

  const userSlot = (
    <div className="space-y-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-primary">{profile.full_name ?? user.email}</p>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
      <ThemeSwitcher />
      <LanguageSwitcher />
      <InstallButton />
      <form action={signOutAction}>
        <Button variant="outline" size="sm" className="w-full" type="submit">Log out</Button>
      </form>
    </div>
  );

  return (
    <AppShell items={dashboardNav} brand={siteConfig.name} homeHref="/dashboard" userSlot={userSlot}>
      {children}
    </AppShell>
  );
}
