export function DashboardPreview() {
  const rows = [
    { label: "Define target customer", w: "w-3/4" },
    { label: "Review competitor list", w: "w-1/2" },
    { label: "Draft financial model", w: "w-1/3" },
  ];
  return (
    <div className="rounded-2xl border border-white/10 bg-white p-3 shadow-2xl">
      <div className="flex gap-3 rounded-xl bg-muted p-3 text-left">
        <div className="hidden w-28 shrink-0 space-y-2 sm:block">
          {["Overview", "Ideas", "Analysis", "Plan", "Funding"].map((i, n) => (
            <div key={i} className={"rounded-md px-2 py-1.5 text-xs " + (n === 0 ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
              {i}
            </div>
          ))}
        </div>
        <div className="flex-1 space-y-3">
          <div className="rounded-lg bg-white p-3">
            <p className="text-xs text-muted-foreground">Startup readiness</p>
            <div className="mt-2 h-2 rounded-full bg-muted">
              <div className="h-2 w-2/5 rounded-full bg-accent" />
            </div>
          </div>
          <div className="space-y-2 rounded-lg bg-white p-3">
            <p className="text-xs font-medium text-primary">Next tasks</p>
            {rows.map((r) => (
              <div key={r.label}>
                <p className="text-xs text-muted-foreground">{r.label}</p>
                <div className="mt-1 h-1.5 rounded-full bg-muted"><div className={"h-1.5 rounded-full bg-primary/70 " + r.w} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-muted-foreground">Illustrative preview. Not real user data.</p>
    </div>
  );
}
