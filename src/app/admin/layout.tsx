import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { NavLinks } from "@/components/layout/dashboard-nav";
import { adminNav } from "@/config/nav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-muted">
      <header className="flex h-14 items-center justify-between border-b border-border bg-primary px-4 text-primary-foreground">
        <span className="font-bold">Admin</span>
        <Link href="/dashboard" className="text-sm text-white/80 hover:text-white">Back to app</Link>
      </header>
      <div className="mx-auto flex max-w-7xl gap-6 p-4">
        <aside className="hidden w-52 shrink-0 md:block"><NavLinks items={adminNav} orientation="vertical" /></aside>
        <div className="min-w-0 flex-1">
          <div className="mb-4 md:hidden"><NavLinks items={adminNav} orientation="horizontal" /></div>
          {children}
        </div>
      </div>
    </div>
  );
}
