const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

export function LineChart({
  labels, series,
}: { labels: string[]; series: { name: string; values: number[]; color: string }[] }) {
  const W = 640, H = 260, P = 44;
  const all = series.flatMap((s) => s.values);
  const min = Math.min(0, ...all);
  const max = Math.max(1, ...all);
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, labels.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  return (
    <div>
      <svg viewBox={"0 0 " + W + " " + H} className="w-full" role="img" aria-label="12-month projection chart">
        <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="#94a3b8" strokeDasharray="4 4" />
        <text x={P - 6} y={y(max) + 4} textAnchor="end" fontSize="11" fill="#64748b">{"₹" + compact.format(max)}</text>
        <text x={P - 6} y={y(0) + 4} textAnchor="end" fontSize="11" fill="#64748b">0</text>
        {min < 0 && <text x={P - 6} y={y(min) + 4} textAnchor="end" fontSize="11" fill="#64748b">{"-₹" + compact.format(-min)}</text>}
        {labels.map((l, i) => (
          <text key={l} x={x(i)} y={H - P + 16} textAnchor="middle" fontSize="11" fill="#64748b">{l}</text>
        ))}
        {series.map((s) => (
          <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.5"
            points={s.values.map((v, i) => x(i) + "," + y(v)).join(" ")} />
        ))}
      </svg>
      <div className="flex flex-wrap gap-4 text-xs">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1">
            <span className="inline-block h-2 w-4 rounded" style={{ background: s.color }} />{s.name}
          </span>
        ))}
      </div>
    </div>
  );
}
