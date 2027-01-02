import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";

export async function CtaSection() {
  const { t } = await getT();
  return (
    <section className="px-4 py-20">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-linear-to-br from-hero-start via-hero-mid to-hero-end px-6 py-20 text-center text-white shadow-2xl">
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
        <div aria-hidden className="animate-blob pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/20 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">{t("cta_h")}</h2>
          <p className="mt-4 text-white/85">{t("cta_p")}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-white text-hero-start hover:bg-white/90"><Link href="/signup">{t("ui_start")}</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"><Link href="/readiness">{t("cta_2")}</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
