import { HistoryChart } from "@/components/capstone/HistoryChart";
import { OutcomeChart } from "@/components/capstone/OutcomeChart";
import { RecipeDiagram } from "@/components/capstone/RecipeDiagram";
import { solveProblem, type CapstoneProblem } from "@/lib/capstone";
import { loadLatest } from "@/lib/capstone-store";
import myProblem from "../../../my-problem.json";
import { reportText } from "./report-text";

export const dynamic = "force-dynamic";
export const metadata = { title: "How many loaves to bake next week" };

const money = (v: number) => `$${Math.round(v).toLocaleString("en-US")}`;
const inHundred = (p: number) => `${Math.round(p * 100)} in 100`;

/** Short names for the boxes in the recipe drawing. Edit freely. */
const NODE_NAMES: Record<string, string> = {
  "avg-demand": "Average day's demand",
  demand: "One day's demand",
};
function nodeName(id: string, options: { id: string; label: string }[]) {
  if (NODE_NAMES[id]) return NODE_NAMES[id];
  const option = options.find((o) => id.endsWith(o.id));
  if (option) return `Week's profit at ${option.label.replace(" loaves a day", "")}`;
  return id.replace(/-/g, " ");
}

export default async function CapstonePage() {
  const saved = await loadLatest();
  const problem = (saved?.problem ?? (myProblem as unknown as CapstoneProblem)) as CapstoneProblem;
  const { answer, summary } = saved ?? solveProblem(problem);

  const options = problem.candidates;
  const rec = answer.action;
  const other = options.find((o) => o.id !== rec)?.id ?? rec;
  const label = (id: string) => options.find((o) => o.id === id)?.label ?? id;
  const R = answer.outcomes[rec];
  const O = answer.outcomes[other];
  const limitValue = problem.limit.atLeast ?? problem.limit.atMost ?? 0;

  const history = problem.history;
  const historyKey = Object.keys(history[0] ?? {}).find((k) => k !== "day") ?? "demand";
  const demands = history.map((h) => Number(h[historyKey]));
  const avg = demands.reduce((s, v) => s + v, 0) / Math.max(demands.length, 1);
  const quantities = options
    .map((o) => ({ value: Number(o.id.match(/\d+(?:\.\d+)?/)?.[0]), label: `Bake ${o.id.match(/\d+/)?.[0]}` }))
    .filter((m) => Number.isFinite(m.value));

  const text = reportText({
    recommendedLabel: label(rec),
    otherLabel: label(other),
    typical: money(R.typical),
    typicalOther: money(O.typical),
    low: money(R.low),
    high: money(R.high),
    lowOther: money(O.low),
    highOther: money(O.high),
    chanceShort: inHundred(R.chanceShort),
    chanceShortOther: inHundred(O.chanceShort),
    limit: money(limitValue),
    maxChance: inHundred(problem.limit.maxChance),
    beats: inHundred(answer.chanceActionBeatsOther),
    historyDays: history.length,
    historyAverage: avg.toFixed(1),
    historyLowest: Math.min(...demands),
    historyHighest: Math.max(...demands),
  });

  const nodes = problem.dag.nodes;
  const names = Object.fromEntries(nodes.map((n) => [n.id, nodeName(n.id, options)]));
  const typical = Object.fromEntries(options.map((o) => [o.id, answer.outcomes[o.id].typical]));

  return (
    <main className="mx-auto max-w-3xl px-6 py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent">
        A report for {String(problem.scenario.params.reader ?? "the reader")}
      </p>
      <h1 className="mt-3 text-4xl font-bold">How many loaves to bake next week</h1>

      {/* ── 1. What should I do? ───────────────────────────────────── */}
      <section className="mt-8 rounded-xl border-2 border-accent bg-surface p-6">
        <p data-capstone="recommendation" className="text-xl font-semibold leading-snug">
          {text.recommendation}
        </p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-widest text-muted">Bake</dt>
            <dd className="mt-1 text-2xl font-bold">{label(rec)}</dd>
            <dd className="mt-1 text-xs text-muted">
              option <span data-capstone="action">{rec}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-widest text-muted">Typical week</dt>
            <dd className="mt-1 text-2xl font-bold">
              $<span data-capstone="typical-result">{Math.round(R.typical)}</span>
            </dd>
            <dd className="mt-1 text-xs text-muted">profit</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-widest text-muted">
              Weeks below {money(limitValue)}
            </dt>
            <dd className="mt-1 text-2xl font-bold">
              <span data-capstone="chance-short">{Math.round(R.chanceShort * 100)}%</span>
            </dd>
            <dd className="mt-1 text-xs text-muted">you accept up to {Math.round(problem.limit.maxChance * 100)}%</dd>
          </div>
        </dl>
      </section>

      {/* ── 2. Why not the other option? ───────────────────────────── */}
      <section className="mt-10">
        <h2 className="text-2xl font-bold">Why not {label(other)}?</h2>
        {text.why.map((p, i) => (
          <p key={i} className="mt-3 max-w-prose text-lg">
            {p}
          </p>
        ))}
        <div className="mt-6 rounded-xl border border-line bg-surface p-6">
          <h3 className="font-bold">{summary.runs.toLocaleString("en-US")} possible weeks for each option</h3>
          <div data-capstone="outcome-chart" className="mt-4">
            <OutcomeChart
              histogram={summary.histogram}
              options={[options.find((o) => o.id === rec)!, ...options.filter((o) => o.id !== rec)]}
              recommended={rec}
              limit={limitValue}
              typical={typical}
            />
          </div>
        </div>
      </section>

      {/* ── 3. How sure can I be? ──────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="text-2xl font-bold">How sure can you be?</h2>
        <p data-capstone="uncertainty" className="mt-3 max-w-prose text-lg">
          {text.uncertainty}
        </p>
        <table className="mt-6 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-widest text-muted">
            <tr>
              <th className="py-2 font-semibold"> </th>
              <th className="py-2 font-semibold">Typical week</th>
              <th className="py-2 font-semibold">9 weeks in 10, between</th>
              <th className="py-2 font-semibold">Below {money(limitValue)}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {[rec, other].map((id) => {
              const o = answer.outcomes[id];
              return (
                <tr key={id} className={`border-t border-line ${id === rec ? "font-semibold" : ""}`}>
                  <td className="py-2">{label(id)}</td>
                  <td className="py-2">{money(o.typical)}</td>
                  <td className="py-2">
                    {money(o.low)} and {money(o.high)}
                  </td>
                  <td className="py-2">{inHundred(o.chanceShort)} weeks</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-sm text-muted">
          Weeks where {label(rec)} earns more than {label(other)}:{" "}
          <span className="font-semibold text-ink">{inHundred(answer.chanceActionBeatsOther)}</span>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">What would change this advice</h2>
        <p className="mt-3 max-w-prose text-lg">{text.whatWouldChange}</p>
      </section>

      {/* ── 4. Where do these numbers come from? ───────────────────── */}
      <section className="mt-12 border-t border-line pt-10">
        <h2 className="text-2xl font-bold">Where these numbers come from</h2>

        <div className="mt-6 rounded-xl border border-line bg-surface p-6">
          <h3 className="font-bold">Loaves customers wanted, each past day</h3>
          <div data-capstone="all-data-chart" data-points={history.length} className="mt-4">
            <HistoryChart
              rows={history}
              xKey="day"
              yKey={historyKey}
              xLabel="Day"
              yLabel="Loaves wanted"
              marks={quantities}
            />
          </div>
          <p className="mt-3 text-sm">{text.history}</p>
        </div>

        <div className="mt-6 rounded-xl border border-line bg-surface p-6">
          <h3 className="font-bold">How each possible week is built</h3>
          <div data-capstone="dag" data-nodes={nodes.length} className="mt-4">
            <RecipeDiagram nodes={nodes} edges={problem.dag.edges} names={names} />
            <ol className="mt-5 space-y-2 text-sm">
              {nodes.map((node, i) => (
                <li key={node.id} className="flex gap-3">
                  <span className="font-bold text-accent">{i + 1}.</span>
                  <span>
                    <span className="font-semibold">{names[node.id]}:</span> {node.plain}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </main>
  );
}
