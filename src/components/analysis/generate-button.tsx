"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { generateReportAction } from "@/app/dashboard/business-analysis/actions";

export function GenerateButton({
  ideaId, ready, aiReady, hasReport, needed,
}: { ideaId: string; ready: boolean; aiReady: boolean; hasReport: boolean; needed: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function go() {
    setError("");
    startTransition(async () => {
      const r = await generateReportAction(ideaId);
      if (r.error) setError(r.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <Button variant="accent" disabled={pending || !ready || !aiReady} onClick={go}>
        {pending ? "Analysing… this can take 3 to 4 minutes. Keep this page open." : hasReport ? "Generate a new version" : "Generate business analysis"}
      </Button>
      {!ready && <p className="text-sm text-muted-foreground">Cover {needed} more interview topic(s) first.</p>}
      {!aiReady && <p className="text-sm text-amber-800">AI is not configured. Check the LLM_ settings in .env.local.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
