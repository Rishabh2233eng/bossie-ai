import Link from "next/link";
import { ArrowRight, Check, Send, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardPreview } from "./dashboard-preview";
import { CountUp } from "./count-up";
import { getT } from "@/lib/i18n/server";

const stats = [{ n: 18, k: "hero_s1" }, { n: 12, k: "hero_s2" }, { n: 3, k: "hero_s3" }, { n: 9, k: "hero_s4" }];

export async function Hero() {
  const { t } = await getT();
  return (
    <section className="relative overflow-hidden bg-linear-to-b from-accent-soft to-transparent">
      <div aria-hidden className="bg-grid-soft pointer-events-none absolute inset-0" />
      <div aria-hidden className="animate-blob pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-10 pt-14 md:grid-cols-2 md:pt-20">
        <div className="animate-fade-up">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-accent shadow-sm">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />{t("hero_badge")}
          </p>
          <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-primary md:text-6xl">
            {t("hero_h1a")} <span className="text-gradient">{t("hero_h1b")}</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">{t("hero_sub")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild variant="accent" size="lg"><Link href="/signup">{t("ui_start")} <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/readiness">{t("hero_cta2")}</Link></Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {["hero_chip1", "hero_chip2", "hero_chip3"].map((c) => (<li key={c} className="flex items-center gap-1.5"><Check className="h-4 w-4 text-accent" />{t(c)}</li>))}
          </ul>
          <p className="mt-4 max-w-xl text-xs text-muted-foreground">{t("hero_note")}</p>
        </div>
        <div className="animate-fade-up relative [animation-delay:140ms]">
          <div className="md:[transform:perspective(1400px)_rotateY(-6deg)_rotateX(2deg)]"><DashboardPreview /></div>
          <div className="animate-float absolute -left-3 top-8 hidden items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-primary shadow-xl md:flex"><Landmark className="h-4 w-4 text-accent" />{t("hero_f1")}</div>
          <div className="animate-float absolute -right-2 bottom-16 hidden items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-primary shadow-xl [animation-delay:1.5s] md:flex"><Send className="h-4 w-4 text-accent" />{t("hero_f2")}</div>
        </div>
      </div>
      <dl className="relative mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pb-16 pt-8 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="rounded-2xl border border-border bg-background p-4 shadow-[var(--shadow-card)]">
            <dd className="text-3xl font-extrabold text-primary"><CountUp to={s.n} /></dd>
            <dt className="text-xs text-muted-foreground">{t(s.k)}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
