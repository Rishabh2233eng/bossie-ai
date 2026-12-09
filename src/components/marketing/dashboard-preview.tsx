export function DashboardPreview() {
  const tasks = [
    { label: "Define target customer", w: "w-4/5", done: true },
    { label: "Review competitor list", w: "w-3/5", done: false },
    { label: "Draft financial model", w: "w-2/5", done: false },
  ];
  return (
    <div className="relative">
      <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-linear-to-br from-accent/30 to-transparent blur-2xl" />
      <div className="relative rounded-2xl border border-white/15 bg-white p-3 shadow-2xl">
        <div className="mb-2 flex items-center gap-1.5 px-1">
          <span className="h-2.5 w-2.5 rounded-full bg-red-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-green-300" />
        </div>
        <div className="flex gap-3 rounded-xl bg-muted p-3 text-left">
          <div className="hidden w-28 shrink-0 space-y-1.5 sm:block">
            {["Overview", "Ideas", "Analysis", "Plan", "Funding"].map((i, n) => (
              <div key={i} className={"rounded-lg px-2 py-1.5 text-xs " + (n === 0 ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{i}</div>
            ))}
          </div>
          <div className="flex-1 space-y-3">
            <div className="rounded-xl bg-white p-3 shadow-sm">
              <p className="text-xs text-muted-foreground">Startup completion</p>
              <div className="mt-2 h-2 rounded-full bg-muted"><div className="h-2 w-2/5 rounded-full bg-accent" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white p-3 shadow-sm"><p className="text-xs text-muted-foreground">Interview</p><div className="mt-2 h-2 rounded-full bg-muted"><div className="h-2 w-3/5 rounded-full bg-primary/70" /></div></div>
              <div className="rounded-xl bg-white p-3 shadow-sm"><p className="text-xs text-muted-foreground">Funding gap</p><div className="mt-2 h-2 rounded-full bg-muted"><div className="h-2 w-1/4 rounded-full bg-amber-400" /></div></div>
            </div>
            <div className="space-y-2 rounded-xl bg-white p-3 shadow-sm">
              <p className="text-xs font-medium text-primary">Next tasks</p>
              {tasks.map((t) => (
                <div key={t.label} className="flex items-center gap-2">
                  <span className={"flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] " + (t.done ? "border-accent bg-accent text-white" : "border-border")}>{t.done ? "✓" : ""}</span>
                  <div className="flex-1"><p className="text-xs text-muted-foreground">{t.label}</p><div className="mt-1 h-1.5 rounded-full bg-muted"><div className={"h-1.5 rounded-full bg-primary/60 " + t.w} /></div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">Illustrative preview. Not real user data.</p>
      </div>
    </div>
  );
}
