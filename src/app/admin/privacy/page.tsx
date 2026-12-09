import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { RequestActions, CleanupButton } from "@/components/admin/privacy-actions";
import { logAudit } from "@/lib/audit";
import { RETENTION } from "@/config/privacy";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Privacy (admin)" };

const TYPE: Record<string, string> = { correction: "Correction", deletion: "Account deletion", grievance: "Question or complaint" };
const OPEN = ["open", "in_progress"];

export default async function Page() {
  const { supabase, user } = await requireAdmin();
  await logAudit({ actorId: user.id, action: "admin.view_privacy_queue", entityType: "data_request" });

  const [reqRes, auditRes] = await Promise.all([
    supabase.from("data_requests").select("id,user_id,type,status,details,admin_note,created_at,resolved_at")
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("audit_logs").select("id,actor_id,action,entity_type,entity_id,metadata,created_at")
      .order("created_at", { ascending: false }).limit(100),
  ]);
  const reqs = [...(reqRes.data ?? [])].sort((a, b) => Number(OPEN.includes(b.status as string)) - Number(OPEN.includes(a.status as string)));
  const logs = auditRes.data ?? [];

  const ids = [...new Set([...reqs.map((r) => r.user_id as string | null), ...logs.map((l) => l.actor_id as string | null)].filter((x): x is string => !!x))];
  const { data: profs } = ids.length ? await supabase.from("profiles").select("id,email").in("id", ids) : { data: [] };
  const who = new Map((profs ?? []).map((p) => [p.id as string, (p.email as string) ?? "unknown"]));
  const name = (id: string | null) => (id ? who.get(id) ?? "unknown" : "(deleted or system)");
  const openCount = reqs.filter((r) => OPEN.includes(r.status as string)).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-primary">Privacy requests and audit log</h1>
        <p className="text-sm text-muted-foreground">
          {openCount} open request(s). People expect a timely reply, and the legal deadline for handling requests should be confirmed with counsel. This page shows personal data, and your visits to it are logged.
        </p>
      </div>
      {(reqRes.error || auditRes.error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Could not load data. Make sure the Module 11 database migration has been run.</p>}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">Requests</h2>
        {reqs.length === 0 && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No requests yet.</p>}
        <ul className="space-y-2">
          {reqs.map((r) => (
            <li key={r.id as string} className={cn("space-y-2 rounded-xl border bg-background p-3", OPEN.includes(r.status as string) ? "border-accent" : "border-border opacity-70")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{TYPE[r.type as string]} <span className="font-normal text-muted-foreground">· {r.status} · {name(r.user_id as string | null)} · {new Date(r.created_at as string).toLocaleString("en-IN")}</span></p>
                <RequestActions id={r.id as string} type={r.type as string} status={r.status as string} />
              </div>
              {r.details && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{r.details}</p>}
              {r.admin_note && <p className="text-sm"><span className="font-medium">Note:</span> {r.admin_note}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">Operational data cleanup</h2>
        <p className="text-sm text-muted-foreground">
          Removes resolved error entries older than {RETENTION.resolvedErrorLogDays} days, webhook records older than {RETENTION.webhookEventDays} days and expired rate-limit records. These periods are placeholders for legal review, and this does not run automatically.
        </p>
        <CleanupButton />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">Audit log (latest 100)</h2>
        <p className="text-xs text-muted-foreground">Older entries may contain email addresses in their details. Their retention period needs a decision from counsel.</p>
        <div className="overflow-x-auto rounded-2xl border border-border bg-background">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="p-2">When</th><th>Who</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id as string} className="border-t border-border align-top">
                  <td className="p-2 whitespace-nowrap">{new Date(l.created_at as string).toLocaleString("en-IN")}</td>
                  <td>{name(l.actor_id as string | null)}</td>
                  <td className="font-mono text-xs">{l.action}</td>
                  <td className="text-xs">{l.entity_type}{l.entity_id ? " " + String(l.entity_id).slice(0, 8) : ""}</td>
                  <td className="max-w-xs break-words text-xs text-muted-foreground">{JSON.stringify(l.metadata ?? {}).slice(0, 120)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
