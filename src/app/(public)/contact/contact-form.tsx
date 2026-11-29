"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ContactForm({ email }: { email: string }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [message, setMessage] = useState("");

  if (!email) {
    return <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">Support email is not configured yet. Set NEXT_PUBLIC_SUPPORT_EMAIL in your environment.</p>;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const subject = encodeURIComponent("Support request from " + name);
    const body = encodeURIComponent(message + "\n\nReply to: " + from);
    window.location.href = "mailto:" + email + "?subject=" + subject + "&body=" + body;
  }

  const field = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  return (
    <form onSubmit={submit} className="space-y-4">
      <input required className={field} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
      <input required type="email" className={field} placeholder="Your email" value={from} onChange={(e) => setFrom(e.target.value)} />
      <textarea required rows={5} className={field} placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value)} />
      <Button type="submit" variant="accent">Open in email app</Button>
      <p className="text-xs text-muted-foreground">This opens your email app with the message ready to send.</p>
    </form>
  );
}
