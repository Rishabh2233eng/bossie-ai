import Link from "next/link";
import { siteConfig } from "@/config/site";
import { BrandMark } from "./brand";

const cols = [
  { title: "Product", links: [["/features", "Features"], ["/readiness", "Readiness check"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]] },
  { title: "Company", links: [["/about", "About"], ["/contact", "Contact"]] },
  { title: "Legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"]] },
] as const;

export function Footer() {
  return (
    <footer className="mt-10 border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-5">
        <div className="md:col-span-2">
          <BrandMark name={siteConfig.name} />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">{siteConfig.description}</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="mb-3 text-sm font-semibold text-primary">{c.title}</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {c.links.map(([href, label]) => (<li key={href}><Link href={href} className="transition-colors hover:text-primary">{label}</Link></li>))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground">
        Projections and analysis are estimates, not guarantees. Funding matches and investor outreach never guarantee a reply or funding.
        <br />© {new Date().getFullYear()} {siteConfig.name}
      </div>
    </footer>
  );
}
