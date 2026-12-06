"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toggleSaveAction } from "@/app/dashboard/funding/actions";

export function SaveButton({ ideaId, sourceId, saved }: { ideaId: string; sourceId: string; saved: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  function go() {
    setError("");
    start(async () => {
      const r = await toggleSaveAction(ideaId, sourceId, !saved);
      if (r.error) setError(r.error);
      router.refresh();
    });
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button size="sm" variant={saved ? "default" : "outline"} disabled={pending} onClick={go} aria-pressed={saved}>
        {saved ? "Saved" : "Save"}
      </Button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
