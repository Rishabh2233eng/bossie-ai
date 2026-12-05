"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createTaskAction } from "@/app/dashboard/action-plan/actions";

export function AddTaskButton({ ideaId, text }: { ideaId: string; text: string }) {
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function add() {
    setError("");
    startTransition(async () => {
      const r = await createTaskAction(ideaId, {
        title: text.slice(0, 200),
        notes: "From your business analysis (AI estimate). Check it before acting: " + text,
        dueDate: null,
      });
      if (r.error) setError(r.error);
      else setAdded(true);
      router.refresh();
    });
  }

  return (
    <span className="ml-2 inline-flex items-center gap-2">
      <Button size="sm" variant="outline" disabled={pending || added} onClick={add}>
        {added ? "Added" : pending ? "Adding…" : "Add to tasks"}
      </Button>
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </span>
  );
}
