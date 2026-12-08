"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { syncSubscriptionAction, cancelSubscriptionAction } from "@/app/dashboard/billing/actions";

export function ManageButtons({ canCancel }: { canCancel: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  function run(fn: () => Promise<{ error?: string; message?: string }>) {
    setError("");
    setMessage("");
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      else setMessage(r.message ?? "Done.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(syncSubscriptionAction)}>Refresh status</Button>
        {canCancel && (
          <Button size="sm" variant="outline" disabled={pending}
            onClick={() => { if (window.confirm("Cancel your subscription? You keep your plan until the end of the period you have paid for.")) run(cancelSubscriptionAction); }}>
            Cancel subscription
          </Button>
        )}
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-green-50 p-2 text-sm text-green-800">{message}</p>}
    </div>
  );
}
