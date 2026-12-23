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
    <footer className="relative mt-10 overflow-hidden bg-hero-start text-white">
      <div aria-hidden className="pointer-events-none absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-accent/25 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-5">
        <div className="md:col-span-2">
          <BrandMark name={siteConfig.name} light />
          <p className="mt-4 max-w-sm text-sm text-white/75">{siteConfig.description}</p>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="mb-3 text-sm font-semibold">{c.title}</p>
            <ul className="space-y-2 text-sm text-white/75">
              {c.links.map(([href, label]) => (<li key={href}><Link href={href} className="transition-colors hover:text-white">{label}</Link></li>))}
            </ul>
          </div>
        ))}
      </div>
      <div className="relative border-t border-white/10 px-4 py-5 text-center text-xs text-white/65">
        Projections and analysis are estimates, not guarantees. Funding matches and investor outreach never guarantee a reply or funding.
        <br />© {new Date().getFullYear()} {siteConfig.name}
      </div>
    </footer>
  );
}
