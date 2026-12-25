import { cleanLine } from "@/lib/outreach/core";

function fromAddr(): string | null {
  const a = (process.env.NOTIFY_FROM_EMAIL || process.env.OUTREACH_FROM_EMAIL || "").trim();
  return /^[^\s<>"@]+@[^\s<>"@]+\.[^\s<>"@]+$/.test(a) ? a : null;
}
export const notifyConfigured = () => Boolean(process.env.RESEND_API_KEY && fromAddr());

export async function sendNotifyEmail(a: { to: string; subject: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = fromAddr();
  if (!key || !from) throw new Error("Email is not configured.");
  const brand = cleanLine(process.env.NEXT_PUBLIC_BRAND_NAME ?? "Bossie AI", 40) || "Bossie AI";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: brand + " <" + from + ">", to: [a.to], subject: cleanLine(a.subject, 120), text: a.text }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error("Email service error " + res.status);
}
