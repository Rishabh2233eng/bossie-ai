import { z } from "zod";

export const STATUSES = ["new", "drafted", "contacted", "replied", "meeting", "declined", "no_response", "do_not_contact"] as const;
export type ContactStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ContactStatus, string> = {
  new: "Added", drafted: "Drafted", contacted: "Contacted", replied: "Replied", meeting: "Meeting",
  declined: "Declined", no_response: "No response", do_not_contact: "Do not contact",
};

export const OUTCOMES = ["interested", "more_info", "meeting", "declined", "do_not_contact"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_LABEL: Record<Outcome, string> = {
  interested: "Interested", more_info: "Asked for more information", meeting: "Meeting or call agreed",
  declined: "Declined", do_not_contact: "Asked not to be contacted again",
};
export function statusForOutcome(o: Outcome): ContactStatus {
  return o === "meeting" ? "meeting" : o === "declined" ? "declined" : o === "do_not_contact" ? "do_not_contact" : "replied";
}

export const TYPES = ["angel", "vc", "incubator", "accelerator", "corporate_program", "family_office", "other"] as const;
export type InvestorType = (typeof TYPES)[number];
export const TYPE_LABEL: Record<InvestorType, string> = {
  angel: "Angel investor or network", vc: "Venture capital", incubator: "Incubator", accelerator: "Accelerator",
  corporate_program: "Corporate programme", family_office: "Family office", other: "Other",
};

export const LIMITS = { dailyEmails: 5, contactsPerIdea: 50, emailsPerContact: 2, followUpDays: 7, noteChars: 300 };

// Removes line breaks, control characters and characters that could alter an email header.
export function cleanLine(s: unknown, max: number): string {
  if (typeof s !== "string") return "";
  return s.replace(/[\u0000-\u001f\u007f<>"\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function fromHeader(senderName: string, brand: string, address: string): string {
  const n = cleanLine(senderName, 60);
  const display = (n ? n + " via " : "") + (cleanLine(brand, 40) || "Bossie AI");
  return display + " <" + address + ">";
}

export function httpUrl(u: string): string | null {
  try {
    const x = new URL(u);
    return x.protocol === "https:" || x.protocol === "http:" ? x.toString() : null;
  } catch {
    return null;
  }
}

export function linkedInUrl(u: string): string | null {
  try {
    const x = new URL(u);
    const h = x.hostname.toLowerCase();
    if (x.protocol !== "https:") return null;
    if (!(h === "linkedin.com" || h.endsWith(".linkedin.com"))) return null;
    if (!/^\/(in|company)\/[^/]+/.test(x.pathname)) return null;
    return x.origin + x.pathname;
  } catch {
    return null;
  }
}

export function hasPlaceholders(text: string): boolean {
  return /\[[^\]\n]{1,80}\]/.test(text) || /\{[^}\n]{1,80}\}/.test(text);
}

export function appendFooter(body: string, senderName: string, brand: string): string {
  return (
    body.trim() + "\n\n--\n" + (cleanLine(senderName, 60) || "A founder") + "\n" +
    "Sent via " + (cleanLine(brand, 40) || "Bossie AI") + " on behalf of the founder. " +
    "If you would rather not receive messages like this, reply 'no thanks' and you will not be contacted again."
  );
}

// Returns an error message if another email to this contact is not allowed yet.
export function emailSendCheck(previous: Date[], now: Date = new Date()): string | null {
  if (previous.length >= LIMITS.emailsPerContact) {
    return "You have already emailed this person " + previous.length + " times. Do not send more.";
  }
  if (previous.length > 0) {
    const last = Math.max(...previous.map((d) => d.getTime()));
    const wait = LIMITS.followUpDays * 86400000 - (now.getTime() - last);
    if (wait > 0) return "Wait about " + Math.ceil(wait / 86400000) + " more day(s) before following up. Give people time to reply.";
  }
  return null;
}

const nn = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
const opt = (max: number, msg: string) => z.string().trim().max(max, msg).nullable();

export const contactSchema = z.object({
  organization: z.string().trim().min(1, "Enter the organization or firm name.").max(150, "Organization name is too long."),
  contact_name: opt(100, "Name is too long."),
  role: opt(100, "Role is too long."),
  investor_type: z.enum(TYPES, { error: "Choose a type." }),
  focus_notes: opt(1000, "Notes are too long (max 1000 characters)."),
  website_url: z.string().nullable().refine((v) => v === null || httpUrl(v) !== null, "Website must be a full web address starting with https://"),
  source_url: z.string().refine((v) => httpUrl(v) !== null, "Enter the web page where you found this contact. It is needed so the record can be checked."),
  email: z.string().trim().toLowerCase().max(200, "Email is too long.").nullable()
    .refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email address, or leave it empty."),
  linkedin_url: z.string().nullable().refine((v) => v === null || linkedInUrl(v) !== null, "Enter a LinkedIn profile or company address (linkedin.com/in/... or /company/...)."),
});

export function parseContact(i: Record<string, unknown>) {
  const r = contactSchema.safeParse({
    organization: typeof i.organization === "string" ? i.organization : "",
    contact_name: nn(i.contact_name), role: nn(i.role), investor_type: i.investor_type, focus_notes: nn(i.focus_notes),
    website_url: nn(i.website_url), source_url: typeof i.source_url === "string" ? i.source_url.trim() : "",
    email: nn(i.email), linkedin_url: nn(i.linkedin_url),
  });
  if (!r.success) return r;
  return {
    success: true as const,
    data: {
      ...r.data,
      website_url: r.data.website_url ? httpUrl(r.data.website_url) : null,
      linkedin_url: r.data.linkedin_url ? linkedInUrl(r.data.linkedin_url) : null,
      source_url: httpUrl(r.data.source_url) as string,
    },
  };
}

const draftSchema = z.object({ subject: z.string(), email_body: z.string(), linkedin_note: z.string(), linkedin_message: z.string() });
export type Draft = { subject: string; email_body: string; linkedin_note: string; linkedin_message: string };

export function normalizeDraft(raw: unknown): Draft {
  const p = draftSchema.safeParse(raw);
  if (!p.success) throw new Error("Unexpected draft shape");
  const d: Draft = {
    subject: cleanLine(p.data.subject, 120),
    email_body: p.data.email_body.replace(/\r/g, "").trim().slice(0, 2000),
    linkedin_note: p.data.linkedin_note.replace(/\s+/g, " ").trim(),
    linkedin_message: p.data.linkedin_message.replace(/\r/g, "").trim().slice(0, 1500),
  };
  if (!d.subject || d.email_body.length < 60 || !d.linkedin_note || !d.linkedin_message) throw new Error("Draft too short or empty");
  if (d.linkedin_note.length > LIMITS.noteChars) throw new Error("LinkedIn note too long");
  if ([d.subject, d.email_body, d.linkedin_note, d.linkedin_message].some(hasPlaceholders)) throw new Error("Draft contains placeholders");
  return d;
}
