import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { adminNav } from "@/config/nav";
import { siteConfig } from "@/config/site";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  const userSlot = (
    <div className="space-y-3">
      <p className="truncate text-xs text-muted-foreground">Signed in as {user.email}</p>
      <Button asChild variant="outline" size="sm" className="w-full"><Link href="/dashboard">Back to app</Link></Button>
    </div>
  );
  return (
    <AppShell items={adminNav} brand={siteConfig.name} badge="Admin" homeHref="/admin" userSlot={userSlot}>
      {children}
    </AppShell>
  );
}
