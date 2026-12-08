"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { resolveErrorAction, clearResolvedErrorsAction } from "@/app/admin/actions";

export function ResolveButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => { await resolveErrorAction(id); router.refresh(); })}>Mark resolved</Button>
  );
}

export function ClearResolvedButton() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2">
      <Button size="sm" variant="outline" disabled={pending}
        onClick={() => { if (window.confirm("Permanently delete all resolved entries?")) start(async () => { const r = await clearResolvedErrorsAction(); setMsg(r.error ?? r.message ?? ""); router.refresh(); }); }}>
        Clear resolved
      </Button>
      {msg && <span role="status" className="text-xs text-muted-foreground">{msg}</span>}
    </span>
  );
}
