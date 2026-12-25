import { adminClient } from "@/lib/supabase/admin";
import { todayIST } from "@/lib/dates";
import { siteConfig } from "@/config/site";
import { dueBuckets, taskReminder, followupReminder, firstName } from "./text";
import { sendNotifyEmail } from "./email";
import { logErr } from "@/lib/errors";

const MAX_SEND = 50;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runDaily(dry: boolean) {
  const admin = adminClient();
  const today = todayIST();
  const base = siteConfig.url.replace(/\/$/, "");
  const brand = siteConfig.name;
  const [t, f] = await Promise.all([
    admin.from("startup_tasks").select("user_id,due_date").eq("status", "todo").not("due_date", "is", null).lte("due_date", today).limit(5000),
    admin.from("outreach_contacts").select("user_id").eq("status", "contacted").eq("do_not_contact", false)
      .lte("updated_at", new Date(Date.now() - 7 * 86400000).toISOString()).limit(5000),
  ]);
  if (t.error || f.error) throw new Error("Could not read reminder data: " + (t.error?.message ?? f.error?.message));
  const taskMap = dueBuckets((t.data ?? []) as { user_id: string; due_date: string | null }[], today);
  const follow = new Map<string, number>();
  for (const r of f.data ?? []) follow.set(r.user_id as string, (follow.get(r.user_id as string) ?? 0) + 1);
  const ids = [...new Set([...taskMap.keys(), ...follow.keys()])].slice(0, 200);
  const out = { candidates: 0, sent: 0, failed: 0, dry };
  if (!ids.length) return out;

  const { data: profs, error } = await admin.from("profiles").select("id,email,full_name,email_reminders,suspended").in("id", ids);
  if (error) throw new Error("Could not read profiles: " + error.message);

  let limit = false;
  for (const p of profs ?? []) {
    if (limit) break;
    if (!p.email || p.email_reminders === false || p.suspended === true) continue;
    const id = p.id as string;
    const name = firstName(p.full_name as string | null);
    const jobs: { kind: string; subject: string; text: string }[] = [];
    const tb = taskMap.get(id);
    if (tb) jobs.push({ kind: "task_reminder", ...taskReminder({ name, today: tb.today, overdue: tb.overdue, base, brand }) });
    const fc = follow.get(id);
    if (fc) jobs.push({ kind: "outreach_followup", ...followupReminder({ name, count: fc, base, brand }) });
    for (const j of jobs) {
      out.candidates++;
      if (dry) continue;
      if (out.sent + out.failed >= MAX_SEND) { limit = true; break; }
      const claim = await admin.from("notification_log").insert({ user_id: id, kind: j.kind, day: today });
      if (claim.error) continue; // already sent today
      try {
        await sendNotifyEmail({ to: p.email as string, subject: j.subject, text: j.text });
        out.sent++;
      } catch (e) {
        out.failed++;
        await admin.from("notification_log").delete().eq("user_id", id).eq("kind", j.kind).eq("day", today);
        await logErr("Reminder email failed:", e);
      }
      await sleep(700);
    }
  }
  return out;
}
