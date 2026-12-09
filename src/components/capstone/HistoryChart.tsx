/** Every row of the history, one bar per row. */
export function HistoryChart({
  rows,
  xKey,
  yKey,
  xLabel,
  yLabel,
  marks = [],
}: {
  rows: Record<string, number>[];
  xKey: string;
  yKey: string;
  xLabel: string;
  yLabel: string;
  marks?: { value: number; label: string }[];
}) {
  const W = 640;
  const H = 230;
  const pad = { l: 40, r: 110, t: 16, b: 40 };
  const values = rows.map((r) => Number(r[yKey]) || 0);
  const top = Math.max(...values, ...marks.map((m) => m.value)) * 1.1 || 1;
  const band = (W - pad.l - pad.r) / Math.max(rows.length, 1);
  const y = (v: number) => H - pad.b - (v / top) * (H - pad.t - pad.b);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${yLabel} for each ${xLabel}`}>
      {rows.map((r, i) => {
        const v = Number(r[yKey]) || 0;
        const x0 = pad.l + i * band + band * 0.15;
        return (
          <g key={i}>
            <rect x={x0} y={y(v)} width={band * 0.7} height={y(0) - y(v)} rx={3} fill="var(--accent)" fillOpacity={0.7} />
            <text x={x0 + band * 0.35} y={y(v) + 17} textAnchor="middle" fontSize="12" fontWeight={600} fill="var(--accent-ink)">
              {v}
            </text>
            <text x={x0 + band * 0.35} y={H - pad.b + 16} textAnchor="middle" fontSize="12" fill="var(--muted)">
              {r[xKey]}
            </text>
          </g>
        );
      })}
      <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="var(--line)" />
      {marks.map((m) => (
        <g key={m.label}>
          <line x1={pad.l} x2={W - pad.r + 6} y1={y(m.value)} y2={y(m.value)} stroke="var(--ink)" strokeDasharray="4 4" />
          <text x={W - pad.r + 10} y={y(m.value) + 4} fontSize="12" fill="var(--ink)">
            {m.label}
          </text>
        </g>
      ))}
      <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="var(--muted)">
        {xLabel}
      </text>
    </svg>
  );
}
