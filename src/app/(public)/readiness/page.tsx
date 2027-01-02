import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { ReadinessCheck } from "@/components/marketing/readiness-check";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Startup readiness check" };

export default async function Page() {
  const { t } = await getT();
  return (
    <Section eyebrow={t("rd_page_eyebrow")} title={t("rd_title")} subtitle={t("rd_page_sub")}>
      <ReadinessCheck />
    </Section>
  );
}
