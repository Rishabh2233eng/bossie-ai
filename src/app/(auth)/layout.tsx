import { Check } from "lucide-react";
import { BrandMark } from "@/components/layout/brand";
import { siteConfig } from "@/config/site";

const points = [
  "An adaptive AI interview that asks one question at a time",
  "Plans and projections in rupees, labelled as estimates",
  "Funding listings checked against official sources",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-linear-to-br from-primary via-[#102a5c] to-[#1e3a8a] p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -right-20 top-1/3 h-80 w-80 rounded-full bg-accent/30 blur-3xl" />
        <BrandMark name={siteConfig.name} light />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">Your Business Idea Deserves More Than Just a Plan.</h2>
          <ul className="mt-8 space-y-3 text-sm text-white/80">
            {points.map((p) => (<li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />{p}</li>))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">© {new Date().getFullYear()} {siteConfig.name}</p>
      </aside>
      <main id="main" className="flex flex-col items-center justify-center bg-muted px-4 py-10">
        <div className="mb-6 lg:hidden"><BrandMark name={siteConfig.name} /></div>
        <div className="animate-fade-up w-full max-w-md rounded-2xl border border-border bg-background p-7 shadow-[var(--shadow-card)]">{children}</div>
      </main>
    </div>
  );
}
