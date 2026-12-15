export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.OUTREACH_FROM_EMAIL);
}

export function fromAddress(): string | null {
  const a = (process.env.OUTREACH_FROM_EMAIL ?? "").trim();
  return /^[^\s<>"@]+@[^\s<>"@]+\.[^\s<>"@]+$/.test(a) ? a : null;
}

export async function sendOutreachEmail(a: { to: string; from: string; subject: string; text: string; replyTo: string }): Promise<{ id: string | null }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email service is not configured.");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({ from: a.from, to: [a.to], subject: a.subject, text: a.text, reply_to: a.replyTo }),
    signal: AbortSignal.timeout(20000),
  });
  const json = (await res.json().catch(() => null)) as { id?: unknown; message?: unknown } | null;
  if (!res.ok) throw new Error("Email service error " + res.status + ": " + String(json?.message ?? "").slice(0, 200));
  return { id: typeof json?.id === "string" ? json.id : null };
}
