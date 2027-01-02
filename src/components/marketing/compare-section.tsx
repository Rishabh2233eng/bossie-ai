import { Check, X } from "lucide-react";
import { Section } from "./section";
import { getT } from "@/lib/i18n/server";
import { siteConfig } from "@/config/site";

export async function CompareSection() {
  const { t } = await getT();
  const n = [1, 2, 3, 4];
  return (
    <Section eyebrow={t("cp_eyebrow")} title={t("cp_title")}>
      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-border bg-background p-6">
          <h3 className="text-lg font-bold text-muted-foreground">{t("cp_old_h")}</h3>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">{n.map((i) => (<li key={i} className="flex gap-2"><X className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />{t("cp_o" + i)}</li>))}</ul>
        </div>
        <div className="rounded-3xl border border-accent/60 bg-linear-to-br from-accent/15 to-transparent p-6 shadow-xl shadow-accent/10">
          <h3 className="text-lg font-bold text-primary">{t("cp_new_h", { brand: siteConfig.name })}</h3>
          <ul className="mt-4 space-y-3 text-sm text-primary">{n.map((i) => (<li key={i} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{t("cp_n" + i)}</li>))}</ul>
        </div>
      </div>
    </Section>
  );
}
