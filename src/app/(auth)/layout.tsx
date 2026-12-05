import Link from "next/link";
import { siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted px-4 py-10">
      <Link href="/" className="mb-6 text-xl font-bold text-primary">{siteConfig.name}</Link>
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-sm">{children}</div>
    </div>
  );
}
