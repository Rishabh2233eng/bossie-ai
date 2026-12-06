import { FUNDING_TYPE_LABELS, safeHttpUrl, verificationAge, type FundingSource, type MatchResult, type Verdict } from "@/lib/funding/matching";
import { MatchReasons } from "./match-reasons";
import { SaveButton } from "./save-button";
import { formatINR, cn } from "@/lib/utils";
import { formatDue } from "@/lib/dates";

const BADGE: Record<Verdict, { text: string; cls: string }> = {
  match: { text: "Meets the listed criteria", cls: "bg-green-50 text-green-800" },
  possible: { text: "Possible fit: some details unknown", cls: "bg-amber-50 text-amber-900" },
  no_match: { text: "Does not match", cls: "bg-slate-100 text-slate-700" },
  closed: { text: "Deadline passed", cls: "bg-red-50 text-red-800" },
};

export function FundingCard({ s, m, saved, ideaId }: { s: FundingSource; m: MatchResult; saved: boolean; ideaId: string }) {
  const site = safeHttpUrl(s.website_url);
  const apply = safeHttpUrl(s.application_url);
  const src = safeHttpUrl(s.source_url);
  const age = verificationAge(s.last_verified_at);
  const range =
    s.min_amount_inr !== null && s.max_amount_inr !== null ? formatINR(s.min_amount_inr) + " to " + formatINR(s.max_amount_inr)
    : s.max_amount_inr !== null ? "Up to " + formatINR(s.max_amount_inr)
    : s.min_amount_inr !== null ? "From " + formatINR(s.min_amount_inr)
    : null;

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-background p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted-foreground">{FUNDING_TYPE_LABELS[s.funding_type]}</p>
          <h3 className="text-lg font-semibold text-primary">{s.name}</h3>
          <p className="text-sm">{s.organization}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", BADGE[m.verdict].cls)}>{BADGE[m.verdict].text}</span>
          <SaveButton ideaId={ideaId} sourceId={s.id} saved={saved} />
        </div>
      </div>

      <div>
        <p className="mb-1 text-xs font-medium text-muted-foreground">Why this {m.verdict === "no_match" || m.verdict === "closed" ? "does not match" : "might fit"} your profile</p>
        <MatchReasons reasons={m.reasons} />
      </div>

      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-muted-foreground">Funding range (if officially published)</dt><dd>{range ?? "Not published in this listing"}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Application deadline</dt><dd>{s.deadline ? formatDue(s.deadline) : "None recorded"}</dd></div>
        {s.geographic_notes && <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Geographic notes</dt><dd>{s.geographic_notes}</dd></div>}
        <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Eligibility (as recorded by an admin: confirm on the official site)</dt><dd className="whitespace-pre-wrap">{s.eligibility}</dd></div>
      </dl>

      <div className="flex flex-wrap gap-3 text-sm">
        {site && <a className="text-accent hover:underline" href={site} target="_blank" rel="noopener noreferrer">Official website</a>}
        {apply && <a className="text-accent hover:underline" href={apply} target="_blank" rel="noopener noreferrer">Application link</a>}
      </div>

      <p className="text-xs text-muted-foreground">
        Source: {src ? <a className="text-accent hover:underline" href={src} target="_blank" rel="noopener noreferrer">{s.source_name}</a> : s.source_name}
        {" · "}Last verified {s.last_verified_at ? new Date(s.last_verified_at).toLocaleDateString("en-IN") : "unknown"}
        {age.stale && <span className="ml-1 font-medium text-amber-800">This check is old. Re-confirm everything on the official site.</span>}
      </p>
    </article>
  );
}
