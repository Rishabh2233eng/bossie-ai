const items = ["Business plan", "Pitch deck", "Financial model", "Funding programmes", "Investor outreach", "AI video interview", "Brand and marketing", "Action plan", "Document library"];

export function Ticker() {
  const row = (hidden?: boolean) => (
    <ul aria-hidden={hidden} className="flex shrink-0 items-center gap-3 pr-3">
      {items.map((i) => (<li key={i} className="whitespace-nowrap rounded-full border border-border bg-background px-4 py-1.5 text-sm text-primary">{i}</li>))}
    </ul>
  );
  return (
    <div className="overflow-hidden border-b border-border bg-muted py-4">
      <div className="marquee flex w-max hover:[animation-play-state:paused]">{row()}{row(true)}</div>
    </div>
  );
}
