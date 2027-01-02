import { Landmark, Send, Video, FileText, Calculator, Palette, ListChecks, type LucideIcon } from "lucide-react";
import { Section } from "./section";
import { getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

function Tile({ icon: Icon, title, body, className, children }: { icon: LucideIcon; title: string; body: string; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("group relative flex flex-col overflow-hidden rounded-3xl border border-border bg-background p-6 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-2xl", className)}>
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent/15 blur-2xl" />
      <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-linear-to-br from-accent to-hero-end text-white shadow-lg shadow-accent/30"><Icon className="h-5 w-5" /></span>
      <h3 className="relative mt-5 text-xl font-bold text-primary">{title}</h3>
      <p className="relative mt-2 text-sm text-muted-foreground">{body}</p>
      {children && <div className="relative mt-5">{children}</div>}
    </div>
  );
}
const pill = "rounded-full border border-border bg-muted px-3 py-1 text-xs text-primary";

export async function ServicesSection() {
  const { t } = await getT();
  return (
    <Section id="services" eyebrow={t("sv_eyebrow")} title={t("sv_title")} subtitle={t("sv_sub")}>
      <div className="grid gap-5 md:grid-cols-6">
        <Tile className="md:col-span-3" icon={Landmark} title={t("sv1_t")} body={t("sv1_b")}>
          <div className="flex flex-wrap gap-2">{["pill_grants", "pill_schemes", "pill_incubators", "pill_accelerators", "pill_angels", "pill_vc"].map((c) => (<span key={c} className={pill}>{t(c)}</span>))}</div>
        </Tile>
        <Tile className="md:col-span-3" icon={Send} title={t("sv2_t")} body={t("sv2_b")}>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium"><span className="rounded-full bg-amber-50 px-3 py-1 text-amber-900">{t("st_drafted")}</span><span aria-hidden className="text-muted-foreground">→</span><span className="rounded-full bg-blue-50 px-3 py-1 text-blue-800">{t("st_sent")}</span><span aria-hidden className="text-muted-foreground">→</span><span className="rounded-full bg-green-50 px-3 py-1 text-green-800">{t("st_replied")}</span></div>
        </Tile>
        <Tile className="md:col-span-2" icon={Video} title={t("sv3_t")} body={t("sv3_b")} />
        <Tile className="md:col-span-2" icon={FileText} title={t("sv4_t")} body={t("sv4_b")} />
        <Tile className="md:col-span-2" icon={Calculator} title={t("sv5_t")} body={t("sv5_b")}>
          <div aria-hidden className="flex h-14 items-end gap-1.5">{[30, 42, 38, 55, 64, 78, 90].map((h) => (<span key={h} className="flex-1 rounded-t bg-linear-to-t from-accent to-hero-end" style={{ height: h + "%" }} />))}</div>
        </Tile>
        <Tile className="md:col-span-3" icon={Palette} title={t("sv6_t")} body={t("sv6_b")} />
        <Tile className="md:col-span-3" icon={ListChecks} title={t("sv7_t")} body={t("sv7_b")} />
      </div>
    </Section>
  );
}
