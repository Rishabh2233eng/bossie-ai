import type { Reason } from "@/lib/funding/matching";
import { cn } from "@/lib/utils";

const ICON = { pass: "✓", fail: "✗", unknown: "?" } as const;
const WORD = { pass: "Matches", fail: "Does not match", unknown: "Unknown" } as const;
const CLS = { pass: "text-green-700", fail: "text-red-700", unknown: "text-amber-700" } as const;

export function MatchReasons({ reasons }: { reasons: Reason[] }) {
  return (
    <ul className="space-y-1 text-sm">
      {reasons.map((r, i) => (
        <li key={i} className="flex gap-2">
          <span aria-hidden className={cn("w-4 shrink-0 font-semibold", CLS[r.result])}>{ICON[r.result]}</span>
          <span className="sr-only">{WORD[r.result]}:</span>
          <span>{r.text}</span>
        </li>
      ))}
    </ul>
  );
}
