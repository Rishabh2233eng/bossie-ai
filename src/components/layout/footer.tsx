import Link from "next/link";
import { siteConfig } from "@/config/site";
import { BrandMark } from "./brand";
import { getT } from "@/lib/i18n/server";
import { navKey } from "@/lib/i18n";

const cols = [
  { key: "footer_product", links: [["/features", "Features"], ["/readiness", "Readiness check"], ["/how-it-works", "How it works"], ["/pricing", "Pricing"]] },
  { key: "footer_company", links: [["/about", "About"], ["/contact", "Contact"]] },
  { key: "footer_legal", links: [["/privacy", "Privacy"], ["/terms", "Terms"]] },
] as const;

export async function Footer() {
  const { t } = await getT();
  return (
    <footer className="mt-10 border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-5">
        <div className="md:col-span-2">
          <BrandMark name={siteConfig.name} />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">{t("footer_desc")}</p>
        </div>
        {cols.map((c) => (
          <div key={c.key}>
            <p className="mb-3 text-sm font-semibold text-primary">{t(c.key)}</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {c.links.map(([href, label]) => (<li key={href}><Link href={href} className="transition-colors hover:text-primary">{t(navKey(label), undefined, label)}</Link></li>))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground">
        {t("footer_note")}
        <br />© {new Date().getFullYear()} {siteConfig.name}
      </div>
    </footer>
  );
}
