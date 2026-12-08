import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { FaqForm, AboutForm } from "@/components/admin/content-forms";
import { getFaqs, getAbout, storedContentKeys } from "@/lib/content/site";

export const metadata: Metadata = { title: "Content (admin)" };

export default async function Page() {
  await requireAdmin();
  const [faqs, about, stored] = await Promise.all([getFaqs(), getAbout(), storedContentKeys()]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Website content</h1>
        <p className="text-sm text-muted-foreground">
          Edit the FAQ and About text shown on the public site. The Privacy Policy and Terms are not editable here because they need review by a qualified Indian legal professional.
          Do not publish claims you cannot back up.
        </p>
      </div>
      <FaqForm items={faqs} stored={stored.includes("faq")} />
      <AboutForm paragraphs={about} stored={stored.includes("about")} />
    </div>
  );
}
