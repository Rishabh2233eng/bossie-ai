import { SECTIONS, LABELS, type Report, type Label } from "@/lib/ai/report";
import { cn } from "@/lib/utils";

function Badge({ label }: { label: Label }) {
  const l = LABELS[label];
  return <span title={l.note} className={cn("ml-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium", l.cls)}>{l.name}</span>;
}

const ratingCls = { low: "bg-red-50 text-red-800", medium: "bg-amber-50 text-amber-900", high: "bg-green-50 text-green-800" };

export function ReportView({ report }: { report: Report }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-background p-4 text-sm">
        <p className="mb-2 font-medium text-primary">How to read this report</p>
        <ul className="grid gap-1 sm:grid-cols-3">
          {(Object.keys(LABELS) as Label[]).map((k) => (
            <li key={k}><Badge label={k} /><span className="ml-1 text-xs text-muted-foreground">{LABELS[k].note}</span></li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">
          No live research tool is connected yet, so nothing here is a verified fact. Statistics, competitors, schemes and costs must be checked by you before you rely on them. Financial figures are estimates, not promises.
        </p>
      </div>

      {report.preliminary && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Preliminary report: the interview is not finished. Finish it and generate a new version for a fuller analysis.
        </p>
      )}

      {SECTIONS.map((s, i) => {
        const sec = report.sections[s.key];
        if (!sec) return null;
        return (
          <section key={s.key} className="rounded-2xl border border-border bg-background p-5">
            <h2 className="text-lg font-semibold text-primary">
              {i + 1}. {s.title}
              {s.key === "feasibility" && report.feasibility_rating && (
                <span className={cn("ml-3 rounded-full px-2 py-0.5 text-xs font-medium", ratingCls[report.feasibility_rating])}>
                  Feasibility: {report.feasibility_rating}
                </span>
              )}
            </h2>
            {sec.summary && <p className="mt-2 text-sm">{sec.summary}</p>}
            {sec.points.length > 0 && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                {sec.points.map((p, j) => (<li key={j}>{p.text}<Badge label={p.label} /></li>))}
              </ul>
            )}
            {s.key === "competitor_analysis" && report.competitors.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <p className="mb-2 text-xs text-amber-900">AI-suggested and not verified. Check each one yourself before relying on it.</p>
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr><th className="py-1 pr-3">Name</th><th className="pr-3">Type</th><th className="pr-3">Strengths</th><th>Weaknesses</th></tr>
                  </thead>
                  <tbody>
                    {report.competitors.map((c, j) => (
                      <tr key={j} className="border-t border-border align-top">
                        <td className="py-2 pr-3 font-medium">{c.name}<div className="text-xs font-normal text-muted-foreground">{c.description}</div></td>
                        <td className="pr-3 capitalize">{c.type}</td>
                        <td className="pr-3">{c.strengths}</td>
                        <td>{c.weaknesses}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
