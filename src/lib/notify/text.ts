export function firstName(full: string | null | undefined): string {
  const n = (full ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().split(/\s+/)[0];
  return n ? n.slice(0, 30) : "there";
}

export function dueBuckets(tasks: { user_id: string; due_date: string | null }[], today: string) {
  const m = new Map<string, { today: number; overdue: number }>();
  for (const t of tasks) {
    if (!t.due_date || t.due_date > today) continue;
    const b = m.get(t.user_id) ?? { today: 0, overdue: 0 };
    if (t.due_date === today) b.today++; else b.overdue++;
    m.set(t.user_id, b);
  }
  return m;
}

const plural = (n: number, w: string) => n + " " + w + (n === 1 ? "" : "s");
const footer = (base: string) =>
  "\n\n--\nYou get this email because reminders are turned on. Turn them off any time: " + base + "/dashboard/notifications";

export function taskReminder(o: { name: string; today: number; overdue: number; base: string; brand: string }) {
  const parts: string[] = [];
  if (o.overdue > 0) parts.push(plural(o.overdue, "overdue task"));
  if (o.today > 0) parts.push(plural(o.today, "task") + " due today");
  return {
    subject: (o.overdue > 0 ? plural(o.overdue, "overdue task") : plural(o.today, "task") + " due today") + " on " + o.brand,
    text: "Hi " + o.name + ",\n\nYour action plan has " + parts.join(" and ") + ".\n\nOpen it here: " + o.base + "/dashboard/action-plan" + footer(o.base),
  };
}

export function followupReminder(o: { name: string; count: number; base: string; brand: string }) {
  return {
    subject: plural(o.count, "investor contact") + " may need a follow-up",
    text: "Hi " + o.name + ",\n\n" + plural(o.count, "investor contact") + " you emailed at least 7 days ago have no recorded reply. If it makes sense, you can send one polite follow-up. Nothing is ever sent automatically, and each contact can receive at most 2 emails.\n\nReview them here: " + o.base + "/dashboard/funding?tab=investors" + footer(o.base),
  };
}
