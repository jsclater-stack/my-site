import type { RecipeNode } from "@/lib/capstone";

/**
 * The recipe as a DAG: one box per node, one arrow per edge, in three rows
 * (averages drawn once, then each day, then the results). Each row is
 * ordered under its parents so no arrows cross.
 */
export function RecipeDiagram({
  nodes,
  edges,
  names,
}: {
  nodes: RecipeNode[];
  edges: [string, string][];
  names: Record<string, string>;
}) {
  const rowOf = (n: RecipeNode) => (n.repeat === "once" ? 0 : n.repeat === "result" ? 2 : 1);
  const number = new Map(nodes.map((n, i) => [n.id, i + 1]));
  const W = 640;
  const boxH = 46;
  const rowGap = 62;
  const pad = 14;
  const H = pad * 2 + 3 * boxH + 2 * rowGap;

  // Lay out row by row; each node sits under the average x of its parents.
  const pos = new Map<string, { x: number; y: number; w: number }>();
  for (let row = 0; row < 3; row++) {
    const inRow = nodes.filter((n) => rowOf(n) === row);
    const want = (n: RecipeNode) => {
      const parents = edges.filter(([, to]) => to === n.id).map(([from]) => pos.get(from)?.x);
      const xs = parents.filter((v): v is number => v !== undefined);
      return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : nodes.indexOf(n);
    };
    const ordered = row === 0 ? inRow : [...inRow].sort((a, b) => want(a) - want(b));
    const slot = (W - pad * 2) / Math.max(ordered.length, 1);
    const w = Math.min(slot - 16, 260);
    ordered.forEach((n, i) => {
      pos.set(n.id, { x: pad + slot * (i + 0.5), y: pad + row * (boxH + rowGap), w });
    });
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="How each possible week is built">
      <defs>
        <marker id="recipe-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted)" />
        </marker>
      </defs>
      {edges.map(([from, to]) => {
        const a = pos.get(from);
        const b = pos.get(to);
        if (!a || !b) return null;
        return (
          <line
            key={`${from}-${to}`}
            x1={a.x}
            y1={a.y + boxH}
            x2={b.x}
            y2={b.y - 2}
            stroke="var(--muted)"
            strokeWidth={1.6}
            markerEnd="url(#recipe-arrow)"
          />
        );
      })}
      {nodes.map((n) => {
        const p = pos.get(n.id)!;
        const row = rowOf(n);
        return (
          <g key={n.id}>
            <rect
              x={p.x - p.w / 2}
              y={p.y}
              width={p.w}
              height={boxH}
              rx={8}
              fill={row === 2 ? "var(--accent)" : "var(--surface)"}
              fillOpacity={row === 2 ? 0.12 : 1}
              stroke={row === 2 ? "var(--accent)" : "var(--line)"}
              strokeWidth={1.5}
            />
            <text x={p.x} y={p.y + boxH / 2 + 5} textAnchor="middle" fontSize="14" fontWeight={600} fill="var(--ink)">
              {number.get(n.id)}. {names[n.id] ?? n.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
