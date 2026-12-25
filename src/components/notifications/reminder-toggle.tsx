"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setRemindersAction } from "@/app/dashboard/notifications/actions";

export function ReminderToggle({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" className="h-4 w-4" checked={on} disabled={pending}
          onChange={(e) => { const v = e.target.checked; setOn(v); setError(""); start(async () => { const r = await setRemindersAction(v); if (r.error) { setError(r.error); setOn(!v); } router.refresh(); }); }} />
        Send me email reminders
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
