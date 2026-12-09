import type { Histogram } from "@/lib/capstone";

/**
 * Both options' simulated weeks, one histogram above the other on the same
 * scale. The dashed line is the reader's limit: bars left of it are weeks
 * that fall short.
 */
export function OutcomeChart({
  histogram,
  options,
  recommended,
  limit,
  typical,
  unitPrefix = "$",
  axisLabel = "Profit in one week",
}: {
  histogram: Histogram;
  options: { id: string; label: string }[];
  recommended: string;
  limit: number;
  typical: Record<string, number>;
  unitPrefix?: string;
  axisLabel?: string;
}) {
  const W = 640;
  const panelH = 110;
  const gap = 26;
  const pad = { l: 16, r: 16, t: 34, b: 42 };
  const H = pad.t + options.length * panelH + (options.length - 1) * gap + pad.b;
  const { from, to, counts } = histogram;
  const bins = counts[options[0].id]?.length ?? 1;
  const max = Math.max(1, ...options.flatMap((o) => counts[o.id] ?? []));
  const x = (v: number) => pad.l + ((v - from) / (to - from || 1)) * (W - pad.l - pad.r);
  const step = (to - from) / bins;
  const money = (v: number) => `${unitPrefix}${Math.round(v).toLocaleString("en-US")}`;
  const limitX = x(Math.min(Math.max(limit, from), to));
  const ticks = 5;
  const bottom = H - pad.b;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`Possible weeks for each option, with the limit of ${money(limit)} marked`}
    >
      {options.map((o, k) => {
        const top = pad.t + k * (panelH + gap);
        const base = top + panelH;
        const y = (c: number) => base - (c / max) * (panelH - 26);
        const isRec = o.id === recommended;
        const colour = isRec ? "var(--accent)" : "var(--muted)";
        const c = counts[o.id] ?? [];
        const t = typical[o.id];
        return (
          <g key={o.id}>
            <text x={W - pad.r} y={top + 12} textAnchor="end" fontSize="13" fontWeight={600} fill="var(--ink)">
              {o.label}
              {isRec ? " (recommended)" : ""}
              {t !== undefined ? (
                <tspan fontWeight={400} fill="var(--muted)">
                  {"  ·  typical "}
                  {money(t)}
                </tspan>
              ) : null}
            </text>
            {c.map((n, i) => {
              const x0 = x(from + i * step);
              const x1 = x(from + (i + 1) * step);
              const short = from + (i + 0.5) * step < limit;
              return (
                <rect
                  key={i}
                  x={x0 + 0.5}
                  y={y(n)}
                  width={Math.max(0, x1 - x0 - 1)}
                  height={base - y(n)}
                  fill={short ? "var(--ink)" : colour}
                  fillOpacity={short ? 0.35 : isRec ? 0.75 : 0.45}
                />
              );
            })}
            <line x1={pad.l} x2={W - pad.r} y1={base} y2={base} stroke="var(--line)" />
            {t !== undefined ? (
              <line x1={x(t)} x2={x(t)} y1={top + 20} y2={base} stroke="var(--ink)" strokeWidth={1.5} />
            ) : null}
          </g>
        );
      })}
      <line x1={limitX} x2={limitX} y1={pad.t - 14} y2={bottom} stroke="var(--ink)" strokeWidth={2} strokeDasharray="5 4" />
      <text x={limitX - 6} y={pad.t - 18} textAnchor="end" fontSize="12" fontWeight={600} fill="var(--ink)">
        Limit {money(limit)}
      </text>
      {Array.from({ length: ticks + 1 }, (_, i) => from + ((to - from) * i) / ticks).map((v, i) => (
        <text
          key={v}
          x={x(v)}
          y={bottom + 18}
          textAnchor={i === 0 ? "start" : i === ticks ? "end" : "middle"}
          fontSize="12"
          fill="var(--muted)"
        >
          {money(v)}
        </text>
      ))}
      <text x={W / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="var(--muted)">
        {axisLabel} · grey bars are weeks below the limit · solid line marks the typical week
      </text>
    </svg>
  );
}
