"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { submitRequestAction, cancelRequestAction } from "@/app/dashboard/privacy/actions";

const inp = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function RequestForm({ hasOpenDeletion }: { hasOpenDeletion: boolean }) {
  const router = useRouter();
  const [type, setType] = useState("correction");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (type === "deletion" && !window.confirm("Ask an administrator to permanently delete your account and business data? Once processed this cannot be undone. Payment records may be kept without your name for accounting.")) return;
    start(async () => {
      const r = await submitRequestAction(type, details);
      if (r.error) setError(r.error);
      else { setMessage(r.message ?? "Submitted."); setDetails(""); }
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="req-type" className="mb-1 block text-xs font-medium">What do you need?</label>
        <select id="req-type" value={type} onChange={(e) => setType(e.target.value)} className={inp + " h-10"}>
          <option value="correction">Correct something I cannot edit myself</option>
          <option value="deletion" disabled={hasOpenDeletion}>Delete my account and data{hasOpenDeletion ? " (already requested)" : ""}</option>
          <option value="grievance">Ask a question or make a complaint about my data</option>
        </select>
      </div>
      <div>
        <label htmlFor="req-details" className="mb-1 block text-xs font-medium">
          Details {type === "deletion" ? "(optional)" : "(required)"}
        </label>
        <textarea id="req-details" rows={4} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} className={inp} />
        <p className="mt-1 text-[11px] text-muted-foreground">Do not include passwords or card numbers.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-2 text-sm text-green-800">{message}</p>}
      <Button type="submit" variant="accent" disabled={pending}>{pending ? "Submitting…" : "Submit request"}</Button>
    </form>
  );
}

export function CancelRequestButton({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2">
      <Button size="sm" variant="outline" disabled={pending}
        onClick={() => start(async () => { const r = await cancelRequestAction(id); setError(r.error ?? ""); router.refresh(); })}>
        Cancel request
      </Button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
