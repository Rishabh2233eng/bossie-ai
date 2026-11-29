import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Page() {
  return (
    <Section title="Privacy Policy">
      <div className="mx-auto max-w-2xl space-y-4 text-muted-foreground">
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Placeholder draft. This page must be reviewed by qualified Indian legal professionals before public launch. It is not legal advice and does not claim legal compliance.
        </p>
        <p>This policy will describe what personal data is collected, the purposes, retention, and how you can access, correct or delete your data, aligned with India's Digital Personal Data Protection Act, 2023.</p>
      </div>
    </Section>
  );
}
