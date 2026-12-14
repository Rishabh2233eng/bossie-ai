import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { RequestForm, CancelRequestButton } from "@/components/privacy/request-form";
import { DownloadLink } from "@/components/toolkit/download-link";
import { ResetForm } from "@/components/auth/forms";
import { signOutEverywhereAction } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { POLICY_VERSION } from "@/config/privacy";

export const metadata: Metadata = { title: "Privacy and data" };

const TYPE: Record<string, string> = { correction: "Correction", deletion: "Account deletion", grievance: "Question or complaint" };
const STATUS: Record<string, string> = { open: "Open", in_progress: "In progress", completed: "Completed", rejected: "Rejected", cancelled: "Cancelled" };
const box = "space-y-3 rounded-2xl border border-border bg-background p-5";

export default async function Page() {
  const { supabase, user } = await requireUser();
  // Filter by user_id explicitly: admins can read other people's rows through their admin policies.
  const [consRes, reqRes] = await Promise.all([
    supabase.from("consents").select("id,purpose,version,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("data_requests").select("id,type,status,details,admin_note,created_at,resolved_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const consents = consRes.data ?? [];
  const requests = reqRes.data ?? [];
  const openDeletion = requests.some((r) => r.type === "deletion" && (r.status === "open" || r.status === "in_progress"));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-primary">Privacy and data</h1>
        <p className="text-sm text-muted-foreground">
          Control your information. Read the full <Link href="/privacy" className="text-accent hover:underline">Privacy Policy</Link> (a draft awaiting legal review).
        </p>
      </div>

      {(consRes.error || reqRes.error) && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Some data could not be loaded. Make sure the Module 11 database migration has been run.</p>
      )}

      <section className={box}>
        <h2 className="text-lg font-semibold text-primary">Download your data</h2>
        <p className="text-sm text-muted-foreground">
          A JSON file with your profile, business ideas, interview answers, reports, documents, tasks, subscription and payment records, consents and requests. You can download it up to 3 times an hour.
        </p>
        <DownloadLink href="/api/privacy/export">Download my data (JSON)</DownloadLink>
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold text-primary">Correction, deletion or a complaint</h2>
        <p className="text-sm text-muted-foreground">
          You can edit your profile in <Link href="/dashboard/settings" className="text-accent hover:underline">Settings</Link> and your interview answers on the Interview page. For anything else, send a request here. An administrator handles requests by hand.
        </p>
        <RequestForm hasOpenDeletion={openDeletion} />
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold text-primary">Your requests</h2>
        {requests.length === 0 ? <p className="text-sm text-muted-foreground">You have not made any requests.</p> : (
          <ul className="space-y-3 text-sm">
            {requests.map((r) => (
              <li key={r.id as string} className="rounded-xl border border-border p-3">
                <p className="font-medium">{TYPE[r.type as string]} <span className="font-normal text-muted-foreground">· {STATUS[r.status as string]} · {new Date(r.created_at as string).toLocaleDateString("en-IN")}</span></p>
                {r.details && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{r.details}</p>}
                {r.admin_note && <p className="mt-1"><span className="font-medium">Reply:</span> {r.admin_note}</p>}
                {r.status === "open" && <div className="mt-2"><CancelRequestButton id={r.id as string} /></div>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold text-primary">Your consent records</h2>
        <p className="text-sm text-muted-foreground">Current policy version: {POLICY_VERSION}. Withdrawing consent means closing your account: use a deletion request above.</p>
        {consents.length === 0 ? <p className="text-sm text-muted-foreground">No consent records found.</p> : (
          <ul className="space-y-1 text-sm">
            {consents.map((c) => (
              <li key={c.id as string}>{c.purpose === "terms" ? "Terms" : c.purpose === "recording" ? "Recording and transcription" : "Privacy Policy"}: version {c.version}, accepted {new Date(c.created_at as string).toLocaleString("en-IN")}</li>
            ))}
          </ul>
        )}
      </section>

      <section className={box}>
        <h2 className="text-lg font-semibold text-primary">Security</h2>
        <p className="text-sm text-muted-foreground">Change your password, or sign out everywhere if you used a shared device.</p>
        <div className="max-w-sm"><ResetForm /></div>
        <form action={signOutEverywhereAction}><Button type="submit" variant="outline">Sign out of all devices</Button></form>
      </section>
    </div>
  );
}
