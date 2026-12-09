/**
 * Capstone engine: run a problem's recipe many times and apply its rule.
 *
 * The recipe (problem.dag) is read node by node, in order:
 *   repeat "once"   → one draw per run (e.g. the average daily demand)
 *   repeat "daily"  → one draw per day of the period, per run
 *   repeat "result" → an option's result, computed from the draws
 * A result's "compute" text is evaluated as written (min, max, ×, −,
 * "sum over the N days of (...)"); if it can't be read, the inventory
 * formula from the problem's params is used instead.
 */

export type DrawSpec = { type: string; [key: string]: unknown };

export type RecipeNode = {
  id: string;
  plain: string;
  repeat: "once" | "daily" | "result" | string;
  draw?: DrawSpec;
  option?: string;
  compute?: string;
  basedOn?: number;
};

export type CapstoneProblem = {
  probeId?: string;
  type?: string;
  domain?: string;
  yours?: boolean;
  scenario: {
    narrative: string;
    params: Record<string, unknown> & { runs?: number; periodLength?: number };
    decisionRule?: string;
  };
  history: Record<string, number>[];
  candidates: { id: string; label: string }[];
  limit: { atLeast?: number; atMost?: number; maxChance: number; plain?: string };
  dag: { nodes: RecipeNode[]; edges: [string, string][] };
};

export type Outcome = { typical: number; low: number; high: number; chanceShort: number };

export type CapstoneAnswer = {
  action: string;
  outcomes: Record<string, Outcome>;
  chanceActionBeatsOther: number;
  reasoning: string;
};

export type Histogram = { from: number; to: number; counts: Record<string, number[]> };

export type CapstoneSummary = { runs: number; histogram: Histogram };

// ── Randomness: seeded, so the same problem always gives the same answer ──
function makeRng(seed: number) {
  let s = seed | 0;
  const uniform = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare: number | null = null;
  const gauss = () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    const u = 1 - uniform();
    const v = uniform();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  const poisson = (lambda: number) => {
    if (lambda <= 0) return 0;
    if (lambda > 60) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * gauss()));
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= uniform();
    } while (p > L);
    return k - 1;
  };
  return { uniform, gauss, poisson };
}
type Rng = ReturnType<typeof makeRng>;

// ── Drawing one value for a node ──────────────────────────────────────────
type Scope = (name: string) => number | undefined;

function param(spec: DrawSpec, keys: string[], scope: Scope): number | undefined {
  for (const key of keys) {
    const raw = spec[key];
    if (raw === undefined || raw === null) continue;
    if (typeof raw === "number") return raw;
    if (typeof raw === "string") {
      const fromNode = scope(raw);
      if (fromNode !== undefined) return fromNode;
      const n = Number(raw);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

function drawOnce(spec: DrawSpec, rng: Rng, scope: Scope): number {
  const type = String(spec.type ?? "").toLowerCase();
  const mean = param(spec, ["mean", "mu", "center", "value"], scope) ?? 0;
  const sd = param(spec, ["sd", "sigma", "spread"], scope) ?? 0;
  switch (type) {
    case "normal":
    case "gaussian":
      return mean + sd * rng.gauss();
    case "lognormal": {
      const mu = param(spec, ["meanlog", "mu"], scope) ?? Math.log(Math.max(mean, 1e-9));
      const sigma = param(spec, ["sdlog", "sigma", "sd"], scope) ?? 0;
      return Math.exp(mu + sigma * rng.gauss());
    }
    case "uniform": {
      const lo = param(spec, ["min", "low", "from"], scope) ?? 0;
      const hi = param(spec, ["max", "high", "to"], scope) ?? 1;
      return lo + (hi - lo) * rng.uniform();
    }
    case "triangular": {
      const lo = param(spec, ["min", "low"], scope) ?? 0;
      const hi = param(spec, ["max", "high"], scope) ?? 1;
      const mode = param(spec, ["mode", "peak"], scope) ?? (lo + hi) / 2;
      const u = rng.uniform();
      const c = (mode - lo) / (hi - lo || 1);
      return u < c ? lo + Math.sqrt(u * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode));
    }
    case "poisson":
      return rng.poisson(param(spec, ["lambda", "mean", "rate"], scope) ?? mean);
    case "bernoulli":
      return rng.uniform() < (param(spec, ["p", "prob"], scope) ?? 0.5) ? 1 : 0;
    case "binomial": {
      const n = Math.round(param(spec, ["n", "size"], scope) ?? 1);
      const p = param(spec, ["p", "prob"], scope) ?? 0.5;
      let k = 0;
      for (let i = 0; i < n; i++) if (rng.uniform() < p) k++;
      return k;
    }
    default:
      return mean;
  }
}

// ── Reading a result's "compute" text ─────────────────────────────────────
type Expr = (get: (name: string) => number) => number;

function compileExpression(source: string): Expr {
  const text = source.replace(/×|·/g, "*").replace(/−|–/g, "-").replace(/÷/g, "/");
  const tokens = text.match(/\d+(?:\.\d+)?|[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z_][A-Za-z0-9_]*)*|[()+\-*/,]/g) ?? [];
  if (tokens.join("").replace(/\s/g, "") !== text.replace(/\s/g, "")) {
    throw new Error(`unreadable compute: ${source}`);
  }
  let i = 0;
  const peek = () => tokens[i];
  const take = (t?: string) => {
    const tok = tokens[i++];
    if (t !== undefined && tok !== t) throw new Error(`expected ${t} in ${source}`);
    return tok;
  };
  const FUNCS: Record<string, (...a: number[]) => number> = {
    min: Math.min, max: Math.max, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
  };
  function expr(): Expr {
    let left = term();
    while (peek() === "+" || peek() === "-") {
      const op = take();
      const right = term();
      const l = left;
      left = op === "+" ? (g) => l(g) + right(g) : (g) => l(g) - right(g);
    }
    return left;
  }
  function term(): Expr {
    let left = factor();
    while (peek() === "*" || peek() === "/") {
      const op = take();
      const right = factor();
      const l = left;
      left = op === "*" ? (g) => l(g) * right(g) : (g) => l(g) / right(g);
    }
    return left;
  }
  function factor(): Expr {
    const tok = take();
    if (tok === undefined) throw new Error(`unexpected end in ${source}`);
    if (tok === "-") {
      const f = factor();
      return (g) => -f(g);
    }
    if (tok === "(") {
      const e = expr();
      take(")");
      return e;
    }
    if (/^\d/.test(tok)) {
      const n = Number(tok);
      return () => n;
    }
    if (peek() === "(" && FUNCS[tok.toLowerCase()]) {
      const fn = FUNCS[tok.toLowerCase()];
      take("(");
      const args: Expr[] = [expr()];
      while (peek() === ",") {
        take(",");
        args.push(expr());
      }
      take(")");
      return (g) => fn(...args.map((a) => a(g)));
    }
    return (g) => g(tok);
  }
  const result = expr();
  if (i !== tokens.length) throw new Error(`trailing text in ${source}`);
  return result;
}

type ResultFn = (value: (name: string, day: number) => number, days: number) => number;

function compileResult(node: RecipeNode, problem: CapstoneProblem, inputId: string): ResultFn {
  const compute = (node.compute ?? "").trim();
  const sum = compute.match(/^sum over (?:the )?(\d+)\s+\w+\s+of\s*\(([\s\S]*)\)\s*$/i);
  try {
    if (sum) {
      const days = Number(sum[1]);
      const inner = compileExpression(sum[2]);
      return (value) => {
        let total = 0;
        for (let d = 0; d < days; d++) total += inner((name) => value(name, d));
        return total;
      };
    }
    if (compute) {
      const whole = compileExpression(compute);
      return (value) => whole((name) => value(name, 0));
    }
  } catch {
    // fall through to the inventory formula
  }
  // Inventory fallback: sell min(demand, q), salvage leftovers, pay for q.
  const p = problem.scenario.params;
  const price = Number(p.salePrice ?? 0);
  const cost = Number(p.unitCost ?? 0);
  const salvage = Number(p.salvageValue ?? 0);
  const label = `${node.option ?? ""} ${compute}`;
  const q = Number(label.match(/(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  return (value, days) => {
    let total = 0;
    for (let d = 0; d < days; d++) {
      const demand = value(inputId, d);
      total += price * Math.min(demand, q) + salvage * Math.max(q - demand, 0) - cost * q;
    }
    return total;
  };
}

// ── Running the recipe ────────────────────────────────────────────────────
function quantile(sorted: Float64Array, q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const r4 = (v: number) => Math.round(v * 10000) / 10000;

export function solveProblem(problem: CapstoneProblem, seed = 20261203): {
  answer: CapstoneAnswer;
  summary: CapstoneSummary;
} {
  const params = problem.scenario.params;
  const runs = Math.max(1000, Math.min(50_000, Number(params.runs ?? 10_000)));
  const days = Math.max(1, Math.round(Number(params.periodLength ?? 1)));
  const nodes = problem.dag.nodes;
  const drawNodes = nodes.filter((n) => n.repeat !== "result");
  const resultNodes = nodes.filter((n) => n.repeat === "result");

  const optionOf = (n: RecipeNode) =>
    n.option ?? problem.candidates.find((c) => n.id.endsWith(c.id))?.id ?? n.id;
  const inputFor = (n: RecipeNode) =>
    problem.dag.edges.find(([, to]) => to === n.id)?.[0] ??
    drawNodes.find((d) => d.repeat !== "once")?.id ??
    drawNodes[drawNodes.length - 1]?.id ??
    "";

  const results = resultNodes.map((n) => ({
    option: optionOf(n),
    fn: compileResult(n, problem, inputFor(n)),
    values: new Float64Array(runs),
  }));

  const rng = makeRng(seed);
  const once = new Map<string, number>();
  const daily = new Map<string, Float64Array>();
  for (const n of drawNodes) if (n.repeat !== "once") daily.set(n.id, new Float64Array(days));

  const valueAt = (name: string, day: number): number => {
    const perDay = daily.get(name);
    if (perDay) return perDay[Math.min(day, days - 1)];
    const v = once.get(name);
    if (v !== undefined) return v;
    const fromParams = Number(params[name]);
    return Number.isFinite(fromParams) ? fromParams : 0;
  };

  for (let r = 0; r < runs; r++) {
    once.clear();
    for (const n of drawNodes) {
      if (!n.draw) continue;
      if (n.repeat === "once") {
        once.set(n.id, drawOnce(n.draw, rng, (name) => (daily.has(name) ? undefined : once.get(name))));
      } else {
        const arr = daily.get(n.id)!;
        for (let d = 0; d < days; d++) {
          arr[d] = drawOnce(n.draw, rng, (name) =>
            daily.has(name) ? daily.get(name)![d] : once.get(name)
          );
        }
      }
    }
    for (const res of results) res.values[r] = res.fn(valueAt, days);
  }

  // ── Summarise each option and apply the rule ─────────────────────────────
  const { atLeast, atMost, maxChance } = problem.limit;
  const falls = (v: number) =>
    atLeast !== undefined ? v < atLeast : atMost !== undefined ? v > atMost : false;

  const outcomes: Record<string, Outcome> = {};
  for (const res of results) {
    const sorted = Float64Array.from(res.values).sort();
    let short = 0;
    for (const v of res.values) if (falls(v)) short++;
    outcomes[res.option] = {
      typical: r2(quantile(sorted, 0.5)),
      low: r2(quantile(sorted, 0.05)),
      high: r2(quantile(sorted, 0.95)),
      chanceShort: r4(short / runs),
    };
  }

  // The rule (as the build guide states it): among the options that fall
  // short no more often than the reader allows, take the one with the higher
  // typical result. If exactly one is safe, that's the answer; if both or
  // neither are safe, take the higher typical result.
  const ids = problem.candidates.map((c) => c.id).filter((id) => outcomes[id]);
  const higher = ids.reduce((a, b) => (outcomes[b].typical > outcomes[a].typical ? b : a));
  const safe = ids.filter((id) => outcomes[id].chanceShort <= maxChance);
  const action = safe.length === 1 ? safe[0] : higher;

  const mine = results.find((r) => r.option === action)!;
  const other = results.find((r) => r.option !== action);
  let beats = 0;
  if (other) for (let r = 0; r < runs; r++) if (mine.values[r] > other.values[r]) beats++;

  const label = (id: string) => problem.candidates.find((c) => c.id === id)?.label ?? id;
  const period = String(params.periodName ?? "period");
  const inN = (p: number) => `${Math.round(p * 100)} in 100`;
  const reasoning = [
    `${label(action)} is recommended: it falls short about ${inN(outcomes[action].chanceShort)} ${period}s`,
    other ? `, against ${inN(outcomes[other.option].chanceShort)} for ${label(other.option)}` : "",
    `, and the limit allows ${inN(maxChance)}. Typical result ${Math.round(outcomes[action].typical).toLocaleString("en-US")}`,
    other ? ` vs ${Math.round(outcomes[other.option].typical).toLocaleString("en-US")}.` : ".",
  ].join("");

  // Histogram on a shared scale, for the report's outcome chart.
  let from = Infinity;
  let to = -Infinity;
  for (const res of results) {
    const sorted = Float64Array.from(res.values).sort();
    from = Math.min(from, quantile(sorted, 0.005));
    to = Math.max(to, quantile(sorted, 0.995));
  }
  const bins = 36;
  const width = (to - from) / bins || 1;
  const counts: Record<string, number[]> = {};
  for (const res of results) {
    const c = new Array(bins).fill(0);
    for (const v of res.values) {
      const b = Math.floor((v - from) / width);
      if (b >= 0 && b < bins) c[b]++;
      else if (b === bins && v <= to + 1e-9) c[bins - 1]++;
    }
    counts[res.option] = c;
  }

  return {
    answer: { action, outcomes, chanceActionBeatsOther: r4(other ? beats / runs : 1), reasoning },
    summary: { runs, histogram: { from: r2(from), to: r2(to), counts } },
  };
}

export function looksLikeProblem(body: unknown): body is CapstoneProblem {
  const p = body as CapstoneProblem | null;
  return Boolean(
    p &&
      p.scenario &&
      Array.isArray(p.candidates) &&
      p.candidates.length > 0 &&
      p.limit &&
      p.dag &&
      Array.isArray(p.dag.nodes)
  );
}
