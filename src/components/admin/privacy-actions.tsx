"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { updateRequestAction, deleteAccountAction, runCleanupAction } from "@/app/admin/privacy/actions";

type R = { error?: string; message?: string };

export function RequestActions({ id, type, status }: { id: string; type: string; status: string }) {
  const router = useRouter();
  const [res, setRes] = useState<R>({});
  const [pending, start] = useTransition();
  function run(fn: () => Promise<R>) {
    setRes({});
    start(async () => { setRes(await fn()); router.refresh(); });
  }
  if (["completed", "rejected", "cancelled"].includes(status)) return null;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {status === "open" && <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => updateRequestAction(id, "in_progress", ""))}>Start</Button>}
      {type !== "deletion" && (
        <Button size="sm" variant="outline" disabled={pending}
          onClick={() => { const n = window.prompt("Reply to the person (optional):"); if (n !== null) run(() => updateRequestAction(id, "completed", n)); }}>Complete</Button>
      )}
      <Button size="sm" variant="ghost" disabled={pending}
        onClick={() => { const n = window.prompt("Reason for rejecting (the person will see this):"); if (n !== null) run(() => updateRequestAction(id, "rejected", n)); }}>Reject</Button>
      {type === "deletion" && (
        <Button size="sm" variant="outline" disabled={pending}
          onClick={() => {
            const t = window.prompt("This permanently deletes the person's account and all their business data, and cancels any live subscription. It cannot be undone. Type DELETE to continue:");
            if (t !== null) run(() => deleteAccountAction(id, t));
          }}>Delete account</Button>
      )}
      {res.error && <span role="alert" className="text-xs text-red-700">{res.error}</span>}
      {res.message && <span role="status" className="text-xs text-green-700">{res.message}</span>}
    </span>
  );
}

export function CleanupButton() {
  const router = useRouter();
  const [res, setRes] = useState<R>({});
  const [pending, start] = useTransition();
  return (
    <div className="space-y-1">
      <Button size="sm" variant="outline" disabled={pending}
        onClick={() => { if (window.confirm("Delete old resolved errors, old webhook records and expired rate-limit records now?")) start(async () => { setRes(await runCleanupAction()); router.refresh(); }); }}>
        Run cleanup now
      </Button>
      {res.error && <p role="alert" className="text-xs text-red-700">{res.error}</p>}
      {res.message && <p role="status" className="text-xs text-green-700">{res.message}</p>}
    </div>
  );
}
