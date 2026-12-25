import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { ReminderToggle } from "@/components/notifications/reminder-toggle";

export const metadata: Metadata = { title: "Email reminders" };

export default async function Page() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("profiles").select("email_reminders").eq("id", user.id).maybeSingle();
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold text-primary">Email reminders</h1>
      <div className="space-y-3 rounded-2xl border border-border bg-background p-5">
        <p className="text-sm text-muted-foreground">Once a day, at most, we can email you about:</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Tasks in your action plan that are due today or overdue.</li>
          <li>Investor contacts you emailed 7 or more days ago with no recorded reply.</li>
        </ul>
        <p className="text-xs text-muted-foreground">Reminders only include counts and a link. They never send anything to investors for you. Emails go to {user.email}.</p>
        <ReminderToggle initial={data?.email_reminders !== false} />
      </div>
    </div>
  );
}
