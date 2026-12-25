"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleItemAction } from "@/app/dashboard/compliance/actions";

export function ComplianceToggle({ ideaId, itemId, done }: { ideaId: string; itemId: string; done: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(done);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <label className="flex items-center gap-2">
        <input type="checkbox" className="h-4 w-4" checked={on} disabled={pending}
          onChange={(e) => { const v = e.target.checked; setOn(v); setError(""); start(async () => { const r = await toggleItemAction(ideaId, itemId, v); if (r.error) { setError(r.error); setOn(!v); } router.refresh(); }); }} />
        Done
      </label>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
