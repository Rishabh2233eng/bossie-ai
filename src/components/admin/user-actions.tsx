"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { suspendUserAction, setAdminAction } from "@/app/admin/actions";

type R = { error?: string; message?: string };

export function UserActions({ id, suspended, isAdmin, isSelf }: { id: string; suspended: boolean; isAdmin: boolean; isSelf: boolean }) {
  const router = useRouter();
  const [msg, setMsg] = useState<R>({});
  const [pending, start] = useTransition();

  function run(fn: () => Promise<R>) {
    setMsg({});
    start(async () => {
      setMsg(await fn());
      router.refresh();
    });
  }

  if (isSelf) return <span className="text-xs text-muted-foreground">This is you</span>;
  return (
    <span className="flex flex-wrap items-center gap-1">
      {suspended ? (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => suspendUserAction(id, false, ""))}>Reactivate</Button>
      ) : !isAdmin ? (
        <Button size="sm" variant="outline" disabled={pending}
          onClick={() => {
            const reason = window.prompt("Reason for suspending this account (optional, visible to admins only):");
            if (reason === null) return;
            run(() => suspendUserAction(id, true, reason));
          }}>Suspend</Button>
      ) : null}
      <Button size="sm" variant="ghost" disabled={pending}
        onClick={() => {
          const q = isAdmin ? "Remove admin access from this person?" : "Make this person an admin? Admins can see all users' accounts and business data.";
          if (window.confirm(q)) run(() => setAdminAction(id, !isAdmin));
        }}>{isAdmin ? "Remove admin" : "Make admin"}</Button>
      {msg.error && <span role="alert" className="text-xs text-red-700">{msg.error}</span>}
      {msg.message && <span role="status" className="text-xs text-green-700">{msg.message}</span>}
    </span>
  );
}
