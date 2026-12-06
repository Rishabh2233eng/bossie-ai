"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { archiveSourceAction, deleteSourceAction } from "@/app/admin/funding-sources/actions";

export function RowActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    start(async () => {
      const r = await fn();
      if (r.error) setError(r.error);
      router.refresh();
    });
  }
  return (
    <span className="flex flex-wrap items-center gap-1">
      {status !== "archived" && (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => archiveSourceAction(id))}>Archive</Button>
      )}
      <Button size="sm" variant="ghost" disabled={pending}
        onClick={() => { if (window.confirm("Delete this listing permanently? This cannot be undone.")) run(() => deleteSourceAction(id)); }}>
        Delete
      </Button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
