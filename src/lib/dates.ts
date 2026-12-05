const TZ = "Asia/Kolkata";

// Today's date in India as YYYY-MM-DD (so deadlines do not flip at the wrong hour on a UTC server).
export function todayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isOverdue(due: string | null, status: string, today: string): boolean {
  return status !== "done" && due !== null && due < today;
}

export function formatDue(due: string): string {
  return new Date(due + "T00:00:00Z").toLocaleDateString("en-IN", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  });
}
