import type { Metadata } from "next";
import { Section } from "@/components/marketing/section";
import { siteConfig } from "@/config/site";
import { POLICY_VERSION } from "@/config/privacy";

export const metadata: Metadata = { title: "Privacy Policy" };

const contact = siteConfig.supportEmail || "[contact email to be added by the operator]";

const parts: { title: string; items: string[] }[] = [
  { title: "What we collect", items: [
    "Account details: your name, email address and sign-in credentials (passwords are handled by our authentication provider).",
    "Profile details you choose to give: state, city, language, experience, business stage, budget and industry.",
    "Business content: the ideas, interview answers, reports, plans, decks, financial models, tasks and saved funding listings, investor contacts and outreach messages you create.",
    "Interview recordings, if you choose to record video or audio answers: the recording, its transcript and short AI feedback. Recordings are stored privately in your account, and the audio is sent to the speech-to-text provider chosen by the operator.",
    "Interview calls: if you invite guests, their video and audio are streamed directly to you, and their audio is included if you record. Guests are shown a notice and a recording indicator.",
    "Billing records: subscription status and payment references from Razorpay. Card and UPI details are handled by Razorpay and are not stored here.",
    "Technical records: AI usage counts, error logs, security audit logs and rate-limit records, which can include identifiers such as your account id.",
  ] },
  { title: "Why we use it", items: [
    "To run your account and the tools you ask for, such as the AI interview, analysis, documents and funding matching.",
    "To take payments and manage your subscription.",
    "To keep the service secure, prevent abuse and fix problems.",
  ] },
  { title: "Who else handles your data", items: [
    "Our database and authentication provider (Supabase), which stores your account and business content.",
    "The AI provider configured by the operator. The text you write in interviews and the details used to build reports and documents are sent to it to produce results.",
    "Razorpay, which processes payments.",
    "The operator's hosting provider. [Operator: name the providers and their locations before launch.]",
  ] },
  { title: "Your choices and rights", items: [
    "Download your data from Privacy and data in your dashboard.",
    "Edit your profile and interview answers yourself, or send a correction request.",
    "Ask for your account and business data to be deleted. An administrator processes these requests by hand. Payment records may be kept without your name for accounting.",
    "Send a question or complaint through the same page, or write to " + contact + ".",
  ] },
  { title: "How long we keep data", items: [
    "Account and business data is kept until you delete your account.",
    "Resolved error logs and webhook records are cleaned up periodically. Security audit logs are kept for security purposes. [Operator: confirm all retention periods with counsel.]",
  ] },
];

export default function Page() {
  return (
    <Section title="Privacy Policy">
      <div className="mx-auto max-w-2xl space-y-6 text-muted-foreground">
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Draft (version {POLICY_VERSION}). This text describes how the software currently works. It has not been reviewed by qualified Indian legal professionals and must be before public launch. It is not legal advice and does not claim legal compliance.
        </p>
        {parts.map((p) => (
          <div key={p.title}>
            <h2 className="mb-2 text-lg font-semibold text-primary">{p.title}</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">{p.items.map((i) => (<li key={i}>{i}</li>))}</ul>
          </div>
        ))}
        <p className="text-sm">Grievance contact: {contact}</p>
      </div>
    </Section>
  );
}
