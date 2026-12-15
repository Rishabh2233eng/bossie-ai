import { AgentSection } from "@/components/investors/agent-section";
import Link from "next/link";
import { requireUser } from "@/lib/auth/guards";
import { gateFeature } from "@/lib/billing/gate";
import { resolveIdea } from "@/lib/ideas/resolve";
import { AddContactForm, FromListings } from "@/components/investors/outreach-ui";
import { STATUS_LABEL, STATUSES, TYPE_LABEL, type ContactStatus, type InvestorType } from "@/lib/outreach/core";
import { cn } from "@/lib/utils";
import type { SearchParams } from "@/types";


const BADGE: Record<ContactStatus, string> = {
  new: "bg-slate-100 text-slate-700", drafted: "bg-amber-50 text-amber-900", contacted: "bg-blue-50 text-blue-800", replied: "bg-green-50 text-green-800",
  meeting: "bg-emerald-100 text-emerald-900", declined: "bg-red-50 text-red-800", no_response: "bg-slate-100 text-slate-700", do_not_contact: "bg-red-100 text-red-900",
};

export async function InvestorsTab({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const { supabase, user } = await requireUser();
  const gate = await gateFeature(supabase, user.id, "outreach");
  if (gate) return gate;
  const r = await resolveIdea(supabase, typeof sp.idea === "string" ? sp.idea : null, "/dashboard/funding?tab=investors", "Investor outreach");
  if (!r.idea) return r.node;
  const idea = r.idea;

  const [cRes, eRes, sRes] = await Promise.all([
    supabase.from("outreach_contacts").select("id,organization,contact_name,role,investor_type,email,linkedin_url,status,funding_source_id,created_at")
      .eq("idea_id", idea.id).order("created_at", { ascending: false }).limit(100),
    supabase.from("outreach_events").select("contact_id,kind,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(500),
    supabase.from("funding_sources").select("id,organization,name").eq("status", "verified").in("funding_type", ["angel", "vc", "incubator", "accelerator", "corporate_program"]).order("organization").limit(40),
  ]);
  const contacts = cRes.data ?? [];
  const last = new Map<string, { kind: string; at: string }>();
  for (const e of eRes.data ?? []) if (!last.has(e.contact_id as string)) last.set(e.contact_id as string, { kind: e.kind as string, at: e.created_at as string });
  const added = new Set(contacts.map((c) => c.funding_source_id as string | null).filter(Boolean));
  const sources = (sRes.data ?? []).filter((s) => !added.has(s.id as string)).map((s) => ({ id: s.id as string, organization: s.organization as string, name: s.name as string }));
  const counts = new Map<string, number>();
  for (const c of contacts) counts.set(c.status as string, (counts.get(c.status as string) ?? 0) + 1);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-primary">{idea.title}: investor outreach</h1>
        <p className="text-sm text-muted-foreground">Add investors you found yourself, let the AI draft a personal message, review it, then send it or copy it. Every step is recorded.</p>
      </div>
      <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
        The AI search reads public web pages and shows what each page says, but it can be wrong, so check every result before you contact anyone. Messages are sent only after you approve them, and LinkedIn messages are sent by you. Reaching out never guarantees a reply or funding.
      </p>
      {(cRes.error || sRes.error) && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">Could not load data. Make sure the investor outreach database migration has been run.</p>}

      {contacts.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          {STATUSES.filter((s) => counts.get(s)).map((s) => (<span key={s} className={cn("rounded-full px-3 py-1 font-medium", BADGE[s])}>{STATUS_LABEL[s]}: {counts.get(s)}</span>))}
        </div>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-primary">Your contacts</h2>
        {contacts.length === 0 && <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No contacts yet. Add one below.</p>}
        <ul className="space-y-2">
          {contacts.map((c) => {
            const l = last.get(c.id as string);
            const st = c.status as ContactStatus;
            return (
              <li key={c.id as string}>
                <Link href={"/dashboard/investors/" + c.id + "?idea=" + idea.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-primary">{c.organization}{c.contact_name ? " · " + c.contact_name : ""}</span>
                    <span className="block text-xs text-muted-foreground">
                      {TYPE_LABEL[c.investor_type as InvestorType]} · {c.email ? "email" : "no email"}{c.linkedin_url ? " · LinkedIn" : ""}{l ? " · last activity " + new Date(l.at).toLocaleDateString("en-IN") : ""}
                    </span>
                  </span>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", BADGE[st])}>{STATUS_LABEL[st]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <AgentSection ideaId={idea.id} userId={user.id} userEmail={user.email ?? ""} />
      <FromListings ideaId={idea.id} sources={sources} />
      <AddContactForm ideaId={idea.id} />
    </div>
  );
}
