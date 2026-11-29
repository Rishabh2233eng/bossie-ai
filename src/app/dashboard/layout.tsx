import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { signOutAction } from "@/app/(auth)/actions";
import { NavLinks } from "@/components/layout/dashboard-nav";
import { dashboardNav } from "@/config/nav";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await requireUser();
  if (!profile || !profile.onboarding_completed || !profile.terms_accepted_at) redirect("/onboarding");

  return (
    <div className="min-h-screen bg-muted">
      <header className="flex h-14 items-center justify-between border-b border-border bg-background px-4">
        <Link href="/dashboard" className="font-bold text-primary">{siteConfig.name}</Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-muted-foreground sm:inline">{profile.full_name ?? user.email}</span>
          <form action={signOutAction}><Button variant="outline" size="sm" type="submit">Log out</Button></form>
        </div>
      </header>
      <div className="border-b border-border bg-background p-2 md:hidden">
        <NavLinks items={dashboardNav} orientation="horizontal" />
      </div>
      <div className="mx-auto flex max-w-7xl gap-6 p-4">
        <aside className="hidden w-52 shrink-0 md:block"><NavLinks items={dashboardNav} orientation="vertical" /></aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
