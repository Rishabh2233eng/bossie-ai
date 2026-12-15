import type { Metadata } from "next";
import Link from "next/link";
import { FundingTab } from "./funding-tab";
import { InvestorsTab } from "./investors-tab";
import { cn } from "@/lib/utils";
import type { SearchParams } from "@/types";

export const metadata: Metadata = { title: "Funding and investors" };

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const tab = sp.tab === "investors" ? "investors" : "programmes";
  const idea = typeof sp.idea === "string" && /^[0-9a-fA-F-]{36}$/.test(sp.idea) ? sp.idea : "";
  const tabs = [
    { id: "programmes", label: "Funding programmes", href: "/dashboard/funding" + (idea ? "?idea=" + idea : "") },
    { id: "investors", label: "Investor outreach", href: "/dashboard/funding?tab=investors" + (idea ? "&idea=" + idea : "") },
  ];
  return (
    <div className="space-y-5">
      <nav aria-label="Funding sections" className="inline-flex rounded-xl border border-border bg-background p-1 text-sm">
        {tabs.map((t) => (
          <Link key={t.id} href={t.href} aria-current={tab === t.id ? "page" : undefined}
            className={cn("rounded-lg px-4 py-1.5", tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary")}>{t.label}</Link>
        ))}
      </nav>
      {tab === "investors" ? <InvestorsTab searchParams={searchParams} /> : <FundingTab searchParams={searchParams} />}
    </div>
  );
}
