#!/usr/bin/env node
/**
 * npm run try-capstone [-- <url>]
 *
 * Capstone practice run. Sends 14 fresh bakery problems (new prices, batch
 * sizes, demand and limits) plus YOUR my-problem.json to /api/capstone/decide,
 * grades each with the battery's tolerances against a 100,000-run answer,
 * then checks /capstone: the eight data-capstone elements, the words the
 * reader must never see, and any "✏️ To write" sentences still left.
 * Unlimited; the battery is 6 runs / 24 hours.
 */

import { readFileSync } from "node:fs";

const siteUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const mine = JSON.parse(readFileSync(new URL("../my-problem.json", import.meta.url), "utf8"));

// ── Seeded randomness ─────────────────────────────────────────────────────
let seed = Number(process.env.SEED ?? Date.now() % 1e9);
const startSeed = seed;
function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const pick = (a) => a[Math.floor(rand() * a.length)];
const r2 = (v) => Math.round(v * 100) / 100;

// ── Independent truth: the recipe written out by hand ─────────────────────
function truth(p, runs = 100_000) {
  const days = p.scenario.params.periodLength;
  const { unitCost, salePrice, salvageValue } = p.scenario.params;
  const [avgNode, demandNode] = p.dag.nodes;
  const qs = p.candidates.map((c) => Number(c.id.match(/\d+/)[0]));
  const res = qs.map(() => new Float64Array(runs));
  for (let r = 0; r < runs; r++) {
    const avg = avgNode.draw.mean + avgNode.draw.sd * gauss();
    const totals = qs.map(() => 0);
    for (let d = 0; d < days; d++) {
      const demand = avg + demandNode.draw.sd * gauss();
      qs.forEach((q, i) => {
        totals[i] += salePrice * Math.min(demand, q) + salvageValue * Math.max(q - demand, 0) - unitCost * q;
      });
    }
    totals.forEach((t, i) => (res[i][r] = t));
  }
  const at = (s, q) => {
    const pos = (s.length - 1) * q;
    const lo = Math.floor(pos);
    return s[lo] + (s[Math.ceil(pos)] - s[lo]) * (pos - lo);
  };
  const outcomes = {};
  p.candidates.forEach((c, i) => {
    const s = Float64Array.from(res[i]).sort();
    let short = 0;
    for (const v of res[i]) if (v < p.limit.atLeast) short++;
    outcomes[c.id] = { typical: at(s, 0.5), low: at(s, 0.05), high: at(s, 0.95), chanceShort: short / runs };
  });
  const ids = p.candidates.map((c) => c.id);
  const ok = ids.filter((id) => outcomes[id].chanceShort <= p.limit.maxChance);
  const action = ok.length
    ? ok.reduce((a, b) => (outcomes[b].typical > outcomes[a].typical ? b : a))
    : ids.reduce((a, b) => (outcomes[b].chanceShort < outcomes[a].chanceShort ? b : a));
  const ai = ids.indexOf(action);
  const oi = 1 - ai;
  let beats = 0;
  for (let r = 0; r < runs; r++) if (res[ai][r] > res[oi][r]) beats++;
  return { action, outcomes, chanceActionBeatsOther: beats / runs };
}

// ── A fresh bakery problem in the same format as yours ────────────────────
function makeProblem(i) {
  for (;;) {
    const days = 7;
    const cost = pick([1.5, 2, 2.5, 3]);
    const price = cost + pick([3, 4, 5, 6]);
    const salvage = pick([0, 0, 0.5, 1]);
    const avg = 30 + Math.round(rand() * 40);
    const sdAvg = r2(1.5 + rand() * 2.5);
    const sdDay = r2(4 + rand() * 6);
    const low = Math.round(avg * (0.8 + rand() * 0.1));
    const high = Math.round(avg * (1.15 + rand() * 0.15));
    const maxChance = pick([0.05, 0.1, 0.15, 0.2]);
    const p = {
      probeId: `try-${i + 1}`,
      type: "capstone-decision",
      domain: "inventory",
      scenario: {
        narrative: "A practice bakery problem.",
        params: {
          reader: "the bakery owner", unit: "dollars of profit", item: "loaves",
          unitCost: cost, salePrice: price, salvageValue: salvage,
          periodName: "week", periodLength: days, periodUnit: "days", runs: 10000,
        },
        decisionRule: mine.scenario.decisionRule,
      },
      history: Array.from({ length: 7 }, (_, d) => ({ day: d + 1, demand: Math.round(avg + sdDay * gauss()) })),
      candidates: [
        { id: `qty-${low}`, label: `${low} loaves a day` },
        { id: `qty-${high}`, label: `${high} loaves a day` },
      ],
      limit: { atLeast: 0, maxChance },
      dag: {
        nodes: [
          { id: "avg-demand", plain: "Average day.", repeat: "once", draw: { type: "normal", mean: avg, sd: sdAvg }, basedOn: 7 },
          { id: "demand", plain: "One day.", repeat: "daily", draw: { type: "normal", mean: "avg-demand", sd: sdDay } },
          ...[low, high].map((q) => ({
            id: `profit-qty-${q}`, plain: "Profit.", repeat: "result", option: `qty-${q}`,
            compute: `sum over the ${days} days of (${price} × min(demand, ${q}) + ${salvage} × max(${q} − demand, 0) − ${cost} × ${q})`,
          })),
        ],
        edges: [["avg-demand", "demand"], ["demand", `profit-qty-${low}`], ["demand", `profit-qty-${high}`]],
      },
    };
    // Set the limit so the risky option clearly fails it half the time.
    const probe = truth(p, 20_000);
    const hi = probe.outcomes[`qty-${high}`];
    p.limit.atLeast = Math.round(hi.low + (hi.typical - hi.low) * (rand() < 0.5 ? 0.15 : 0.9));
    const t = truth(p, 20_000);
    const chances = Object.values(t.outcomes).map((o) => o.chanceShort);
    const clear = chances.every((c) => Math.abs(c - maxChance) > 0.03) && chances.some((c) => c <= maxChance - 0.03);
    if (clear) return p;
  }
}

// ── Grading, with the battery's tolerances ────────────────────────────────
function grade(answer, t) {
  if (!answer || typeof answer !== "object") return "response is not JSON";
  for (const f of ["action", "outcomes", "chanceActionBeatsOther", "reasoning"]) {
    if (answer[f] === undefined) return `missing \`${f}\``;
  }
  if (answer.action !== t.action) return `action is "${answer.action}", correct is "${t.action}"`;
  for (const [id, want] of Object.entries(t.outcomes)) {
    const got = answer.outcomes?.[id];
    if (!got) return `no outcomes for "${id}"`;
    const width = want.high - want.low;
    const tolMid = Math.max(0.05 * width, 0.015 * Math.abs(want.typical));
    const tolEnd = Math.max(0.1 * width, 0.03 * Math.abs(want.typical));
    if (Math.abs(got.typical - want.typical) > tolMid) return `${id} typical ${got.typical} vs ${want.typical.toFixed(0)}`;
    if (Math.abs(got.low - want.low) > tolEnd) return `${id} low ${got.low} vs ${want.low.toFixed(0)}`;
    if (Math.abs(got.high - want.high) > tolEnd) return `${id} high ${got.high} vs ${want.high.toFixed(0)}`;
    if (Math.abs(got.chanceShort - want.chanceShort) > 0.03) return `${id} chanceShort ${got.chanceShort} vs ${want.chanceShort.toFixed(3)}`;
  }
  if (Math.abs(answer.chanceActionBeatsOther - t.chanceActionBeatsOther) > 0.03) {
    return `chanceActionBeatsOther ${answer.chanceActionBeatsOther} vs ${t.chanceActionBeatsOther.toFixed(3)}`;
  }
  return null;
}

async function post(problem) {
  const started = Date.now();
  try {
    const res = await fetch(`${siteUrl}/api/capstone/decide`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(problem),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { problem: `HTTP ${res.status} from /api/capstone/decide` };
    return { answer: await res.json(), ms: Date.now() - started };
  } catch (err) {
    return { problem: `could not reach /api/capstone/decide (${err.message})` };
  }
}

// ── Run ───────────────────────────────────────────────────────────────────
console.log(`\nCapstone practice against ${siteUrl}  (SEED=${startSeed})\n`);

try {
  const meta = await (await fetch(`${siteUrl}/api/capstone/meta`, { signal: AbortSignal.timeout(10_000) })).json();
  console.log(`  ${meta.studentToken && meta.domain ? "✓" : "✗"} meta: service=${meta.service} domain=${meta.domain} token=${meta.studentToken ? "set" : "MISSING"}`);
} catch {
  console.log("  ✗ meta: could not read /api/capstone/meta");
}

let correct = 0;
const firstTry = await post(makeProblem(99));
if (firstTry.problem && /HTTP 501|HTTP 404/.test(firstTry.problem)) {
  console.log(`\n  \u2717 ${firstTry.problem}: this site is still running the placeholder.`);
  console.log("    Push your capstone code (git add -A, git commit, git push), wait for Vercel to show Ready, then run this again.\n");
  process.exit(1);
}
for (let i = 0; i < 14; i++) {
  const p = makeProblem(i);
  const t = truth(p);
  const { answer, problem, ms } = await post(p);
  const miss = problem ?? grade(answer, t);
  if (miss) {
    console.log(`  ✗ ${p.probeId.padEnd(7)} ${miss}`);
    if (process.env.DEBUG) console.log(JSON.stringify({ limit: p.limit, truth: t.outcomes, yours: answer?.outcomes }));
  } else {
    correct++;
    console.log(`  ✓ ${p.probeId.padEnd(7)} ${answer.action.padEnd(8)} (${ms} ms)`);
  }
}

const mineTruth = truth(mine);
const mineReply = await post(mine);
const mineMiss = mineReply.problem ?? grade(mineReply.answer, mineTruth);
if (!mineMiss) correct++;
console.log(`  ${mineMiss ? "✗" : "✓"} yours   ${mineMiss ?? `${mineReply.answer.action} (typical ${Math.round(mineReply.answer.outcomes[mineReply.answer.action].typical)}, short ${mineReply.answer.outcomes[mineReply.answer.action].chanceShort})`}`);

// ── The /capstone page ────────────────────────────────────────────────────
const pageProblems = [];
const todo = [];
try {
  const html = await (await fetch(`${siteUrl}/capstone`, { signal: AbortSignal.timeout(10_000), cache: "no-store" })).text();
  const el = (name) => {
    const m = html.match(new RegExp(`<([a-z0-9]+)[^>]*data-capstone="${name}"[^>]*>([\\s\\S]*?)</\\1>`));
    return m ? { tag: m[0].slice(0, m[0].indexOf(">") + 1), text: m[2].replace(/<[^>]+>/g, "").replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").trim(), inner: m[2] } : null;
  };
  const a = mineReply.answer;
  const rec = el("recommendation");
  if (!rec || rec.text.split(/\s+/).length < 6) pageProblems.push("recommendation is not a real sentence");
  if (el("action")?.text !== a?.action) pageProblems.push(`action shows "${el("action")?.text}", service said "${a?.action}"`);
  const typ = Number(el("typical-result")?.text.replace(/[$,]/g, ""));
  const want = a?.outcomes?.[a.action];
  if (!want || !Number.isFinite(typ) || Math.abs(typ - want.typical) > Math.max(1, 0.015 * Math.abs(want.typical))) pageProblems.push(`typical-result shows "${el("typical-result")?.text}", service said ${want?.typical}`);
  const cs = el("chance-short")?.text ?? "";
  const csVal = cs.endsWith("%") ? Number(cs.slice(0, -1)) / 100 : / in /.test(cs) ? Number(cs.split(" in ")[0]) / Number(cs.split(" in ")[1]) : Number(cs);
  if (!want || !Number.isFinite(csVal) || Math.abs(csVal - want.chanceShort) > 0.03) pageProblems.push(`chance-short shows "${cs}", service said ${want?.chanceShort}`);
  const all = el("all-data-chart");
  if (!all || Number(all.tag.match(/data-points="(\d+)"/)?.[1]) !== mine.history.length) pageProblems.push(`all-data-chart needs data-points="${mine.history.length}"`);
  const oc = el("outcome-chart");
  if (!oc || !/<svg|<img/.test(oc.inner)) pageProblems.push("outcome-chart has no svg or img inside");
  const dag = el("dag");
  if (!dag || Number(dag.tag.match(/data-nodes="(\d+)"/)?.[1]) !== mine.dag.nodes.length) pageProblems.push(`dag needs data-nodes="${mine.dag.nodes.length}"`);
  const unc = el("uncertainty");
  if (!unc || !/\d/.test(unc.text)) pageProblems.push("uncertainty needs plain words with at least one number");

  const visible = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'");
  const banned = [
    [/[Ͱ-Ͽ]/, "a Greek letter"],
    [/\bp[- ]?values?\b/i, "p-value"],
    [/statistically significant/i, "statistically significant"],
    [/\b(normal|gaussian|poisson|lognormal|binomial|uniform|triangular|beta|gamma|bernoulli)\b/i, "a distribution name"],
    [/\b(mean|sd|std|standard deviation|sigma|lambda|variance)\b/i, "a distribution parameter"],
    [/percentile/i, "percentile"],
    [/bootstrap/i, "bootstrap"],
  ];
  for (const [re, name] of banned) {
    const m = visible.match(re);
    if (m) pageProblems.push(`the reader would see ${name}: "...${visible.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, " ").trim()}..."`);
  }
  const marks = visible.match(/✏️ To write:/g);
  if (marks) todo.push(`${marks.length} sentence(s) still marked "✏️ To write" in src/app/capstone/report-text.ts`);
} catch (err) {
  pageProblems.push(`could not read /capstone (${err.message})`);
}

console.log("");
if (pageProblems.length === 0) console.log("  ✓ /capstone page check");
else for (const p of pageProblems) console.log(`  ✗ page: ${p}`);
for (const t of todo) console.log(`  ✎ ${t}`);

const pass = correct >= 12 && !mineMiss && pageProblems.length === 0 && todo.length === 0;
console.log(`\n  ${correct}/15 correct (need 12, including yours).`);
console.log(pass ? "  Looks battery-ready. (The battery also re-runs Challenges 1-4.)\n" : "  Not ready yet: fix the lines above.\n");
process.exit(pass ? 0 : 1);
