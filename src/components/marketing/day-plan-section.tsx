import { Section } from "./section";
import { getT } from "@/lib/i18n/server";

export async function DayPlanSection() {
  const { t } = await getT();
  return (
    <Section id="day-plan" muted eyebrow={t("dp_eyebrow")} title={t("dp_title")} subtitle={t("dp_sub")}>
      <ol className="relative mx-auto max-w-3xl space-y-8 border-l-2 border-dashed border-border pl-8">
        {[1, 2, 3, 4, 5].map((n) => (
          <li key={n} className="relative rounded-2xl border border-border bg-background p-5 shadow-[var(--shadow-card)]">
            <span aria-hidden className="absolute -left-[3.2rem] top-4 flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-accent to-hero-end text-sm font-bold text-white shadow-lg shadow-accent/30">{n}</span>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">{t("dp" + n + "_time")}</p>
            <h3 className="mt-1 text-lg font-bold text-primary">{t("dp" + n + "_t")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("dp" + n + "_b")}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
