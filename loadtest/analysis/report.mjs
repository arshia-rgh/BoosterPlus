import { createReadStream } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scheduledCount } from "../config/plan.mjs";
import { durationMs, windows, phaseFor } from "../k6/lib/core/phase-core.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const directory = resolve(process.argv[2] ?? "");
const load = async (p) => JSON.parse(await readFile(p, "utf8"));
const metadata = await load(resolve(directory, "metadata.json"));
if (metadata.analysis_format_version !== 1 || !metadata.slo || !metadata.effective_mix)
  throw new Error("Run lacks immutable analysis snapshots");
const slo = metadata.slo;
const mix = metadata.effective_mix;
const special = ["races", "worker-drain", "rate-limits", "resilience"];
const lifecycleFlows = metadata.lifecycle_flows;
const bounded = metadata.profile === "smoke" || special.includes(metadata.profile) || Boolean(lifecycleFlows);
const required =
  lifecycleFlows ??
  (special.includes(metadata.profile)
    ? [metadata.profile]
    : Object.keys({ ...mix.customer, ...mix.admin, ...mix.booster }));
const intended = new Set(required),
  customers = new Set(Object.keys(mix.customer));
const timeline = metadata.profile_config?.timeline ?? [],
  spans = windows(timeline);
const phases = new Set(spans.map((p) => p.name));
const qualifiedPhases = new Set(
  timeline.filter((p) => slo.phase_slos.includes(p.name) || /^capacity_\d+$/.test(p.name)).map((p) => p.name),
);
const samplesPath = resolve(directory, "samples.json");
const groups = new Map(),
  cohorts = new Map(),
  phaseTotals = new Map();
const failures = new Set(),
  insufficient = new Set();
const flowCounts = Object.fromEntries(
  required.map((flow) => [flow, { starts: 0, completed: 0, failed: 0, outcomes: 0 }]),
);
let dropped = 0,
  unattributedDropped = 0,
  raceOutcomes = 0,
  epoch = null;
// Two streaming passes retain no samples. Launcher time includes preflight and
// cannot locate dropped starts or completions on the k6 scenario timeline.
async function* points() {
  for await (const line of createInterface({ input: createReadStream(samplesPath), crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    if (line.length > 1048576) throw new Error("Result sample exceeds bounded line size");
    const sample = JSON.parse(line);
    if (sample.type === "Point") yield sample;
  }
}
for await (const sample of points())
  if (sample.metric === "lt_timeline_epoch_ms" && sample.data.tags?.scenario === "customer") {
    const value = sample.data.value;
    if (!Number.isFinite(value) || value <= 0 || (epoch !== null && Math.abs(epoch - value) > 1))
      throw new Error("Invalid or inconsistent workload timeline epoch");
    epoch = value;
  }
function actualPhase(time) {
  const at = Date.parse(time);
  return epoch !== null && Number.isFinite(at) ? phaseFor(spans, at - epoch) : "unattributed";
}
function total(phase) {
  if (!phaseTotals.has(phase))
    phaseTotals.set(phase, {
      dropped: 0,
      starts: 0,
      completed: 0,
      actual_completed: 0,
      hard_failures: 0,
      requests: 0,
      request_errors: 0,
      outcomes: 0,
      failed: 0,
    });
  return phaseTotals.get(phase);
}
function cohort(flow, phase) {
  const key = `${flow}|${phase}`;
  if (!cohorts.has(key))
    cohorts.set(key, { flow, phase, starts: 0, completed: 0, failed: 0, outcomes: 0, requests: 0, request_errors: 0 });
  return cohorts.get(key);
}
// Fixed histogram, 32 bins/octave (~2.2% width), last bin catches overflow.
// Declared flow/phase/kind keys and fixed bins keep memory independent of samples.
function add(key, value) {
  if (!groups.has(key)) groups.set(key, { count: 0, sum: 0, max: 0, bins: new Float64Array(846) });
  const item = groups.get(key),
    bin = value <= 0 ? 0 : Math.min(845, Math.ceil(Math.log2(value + 1) * 32));
  item.count++;
  item.sum += value;
  item.max = Math.max(item.max, value);
  item.bins[bin]++;
}
function percentile(item, p) {
  const target = Math.ceil(item.count * p);
  let n = 0;
  for (let bin = 0; bin < item.bins.length; bin++) {
    n += item.bins[bin];
    if (n >= target) return bin === 845 ? item.max : 2 ** (bin / 32) - 1;
  }
  return item.max;
}
for await (const sample of points()) {
  const { value, tags = {}, time } = sample.data,
    name = sample.metric;
  if (!Number.isFinite(value) || value < 0) {
    failures.add("invalid-metric-values");
    continue;
  }
  const flow = tags.flow,
    measured = intended.has(flow);
  const phase = phases.has(tags.phase)
    ? tags.phase
    : ["before", "after"].includes(tags.phase)
      ? tags.phase
      : "unscoped";
  const nowPhase = actualPhase(time);
  if (name === "dropped_iterations") {
    dropped += value;
    if (tags.scenario === "customer" && nowPhase !== "unattributed") total(nowPhase).dropped += value;
    else unattributedDropped += value;
  }
  if (name === "checks" && value === 0) {
    failures.add("correctness-check");
    total(nowPhase).hard_failures++;
  }
  if (["lt_pool_exhausted", "lt_skipped", "lt_auth_lost", "lt_race_violations"].includes(name) && value > 0) {
    failures.add(name);
    total(phases.has(tags.phase) ? phase : nowPhase).hard_failures += value;
  }
  if (name === "lt_race_outcome") raceOutcomes += value;
  if (["lt_flow_started", "lt_flow_iterations", "lt_flow_failed"].includes(name)) {
    if (!measured) {
      failures.add("undeclared-journey-counters");
      continue;
    }
    const global = flowCounts[flow],
      stage = cohort(flow, phase),
      phaseCount = total(phase);
    if (name === "lt_flow_started") {
      global.starts += value;
      stage.starts += value;
      if (customers.has(flow)) phaseCount.starts += value;
    }
    if (name === "lt_flow_iterations") {
      global.completed += value;
      stage.completed += value;
      if (customers.has(flow)) {
        phaseCount.completed += value;
        total(nowPhase).actual_completed += value;
      }
    }
    if (name === "lt_flow_failed") {
      global.outcomes++;
      global.failed += value;
      stage.outcomes++;
      stage.failed += value;
      phaseCount.outcomes++;
      phaseCount.failed += value;
    }
  }
  if (!measured) continue; // Setup/guard/auth helper samples are not workload cohorts.
  if (name === "http_req_duration" && ["api", "page", "stream"].includes(tags.kind))
    add(`${flow}|${phase}|${tags.kind}`, value);
  if (name === "http_req_failed" && ["api", "page", "stream", "asset", "callback"].includes(tags.kind)) {
    const c = cohort(flow, phase),
      p = total(phase);
    c.requests++;
    c.request_errors += value;
    p.requests++;
    p.request_errors += value;
  }
}
if (dropped) failures.add("dropped-arrivals");
if (metadata.profile === "races" && raceOutcomes < 9) failures.add("missing-race-outcomes");
const rows = [];
for (const [key, item] of groups) {
  const [flow, phase, kind] = key.split("|"),
    p95 = percentile(item, 0.95),
    p99 = percentile(item, 0.99);
  const assess = !bounded && qualifiedPhases.has(phase),
    budget =
      kind === "api" || (kind === "stream" && flow === "video_playback")
        ? (slo.per_flow[flow] ?? slo[kind])
        : slo[kind];
  const p95Qualified = assess && item.count >= slo.min_requests_p95,
    p99Qualified = assess && item.count >= slo.min_requests_p99;
  const p95Pass = p95Qualified ? p95 < budget.p95_ms : null,
    p99Pass = p99Qualified ? p99 < budget.p99_ms : null;
  const mandatory = assess && (metadata.profile !== "breakpoint" || customers.has(flow));
  if (mandatory && !p95Qualified) insufficient.add(`${key}:p95-needs-${slo.min_requests_p95}`);
  if (mandatory && !p99Qualified) insufficient.add(`${key}:p99-needs-${slo.min_requests_p99}`);
  if (p95Pass === false || p99Pass === false) failures.add(`latency:${key}`);
  rows.push({
    flow,
    phase,
    kind,
    count: item.count,
    average_ms: item.sum / item.count,
    p95_ms: p95,
    p99_ms: p99,
    assessment: assess ? "performance" : "descriptive-only",
    p95_qualified: p95Qualified,
    p99_qualified: p99Qualified,
    p95_pass: p95Pass,
    p99_pass: p99Pass,
    qualified: p95Qualified && p99Qualified,
    pass: !assess ? null : p95Pass === false || p99Pass === false ? false : p95Pass && p99Pass ? true : null,
  });
}
const primaryKind = (flow) => (flow === "video_playback" ? "stream" : "api");
const throughput = [],
  flowResults = [];
for (const flow of required) {
  const c = flowCounts[flow],
    expected = bounded
      ? 1
      : customers.has(flow)
        ? scheduledCount(mix.customer, metadata.plan.planned_arrival_starts, flow)
        : 1;
  const ratio = slo.per_flow[flow]?.throughput_completion_ratio ?? slo.throughput_completion_ratio,
    minimum = Math.max(1, Math.ceil(expected * ratio));
  const pass = bounded ? c.starts === 1 && c.completed === 1 : c.starts >= minimum && c.completed >= minimum;
  if (!pass) failures.add(`throughput:${flow}`);
  if (c.starts !== c.outcomes || c.completed + c.failed !== c.outcomes) failures.add(`interrupted-journey:${flow}`);
  const errorRate = c.outcomes ? c.failed / c.outcomes : null,
    outcomePass = bounded ? c.failed === 0 : errorRate !== null && errorRate < slo.flow_error_rate;
  if (!outcomePass) failures.add(`journey:${flow}`);
  flowResults.push({ flow, ...c, error_rate: errorRate, pass: outcomePass });
  throughput.push({
    flow,
    expected_minimum: minimum,
    scheduled_starts: customers.has(flow) && !bounded ? expected : null,
    completed: c.completed,
    starts: c.starts,
    journeys_per_second: c.completed / Math.max(1, metadata.plan?.seconds ?? 1),
    pass,
    basis: bounded
      ? "one bounded correctness journey"
      : customers.has(flow)
        ? "scheduled customer arrivals"
        : "closed-loop staff presence; no invented arrival target",
  });
  if (!bounded)
    for (const phase of qualifiedPhases) {
      if (
        (metadata.profile !== "breakpoint" || customers.has(flow)) &&
        !groups.has(`${flow}|${phase}|${primaryKind(flow)}`)
      )
        insufficient.add(`${flow}|${phase}|${primaryKind(flow)}:no-samples`);
      if ((metadata.profile !== "breakpoint" || customers.has(flow)) && !cohorts.get(`${flow}|${phase}`)?.requests)
        insufficient.add(`${flow}|${phase}:no-request-outcomes`);
    }
}
const phaseErrors = [...cohorts.values()].map((c) => {
  const requestRate = c.requests ? c.request_errors / c.requests : null,
    journeyRate = c.outcomes ? c.failed / c.outcomes : null;
  const requestPass = requestRate === null || requestRate < (slo.per_flow[c.flow]?.error_rate ?? slo.error_rate),
    journeyPass = journeyRate === null || (bounded ? c.failed === 0 : journeyRate < slo.flow_error_rate);
  if (!requestPass) failures.add(`request-errors:${c.flow}:${c.phase}`);
  if (!journeyPass) failures.add(`journey-errors:${c.flow}:${c.phase}`);
  return { ...c, request_error_rate: requestRate, journey_error_rate: journeyRate, pass: requestPass && journeyPass };
});
const exit = await load(resolve(directory, "exit.json"));
if (exit.exit_code !== 0) failures.add("runner-exit");
const report = {
  metadata,
  verdict: "pending",
  assessment: bounded ? "bounded-correctness-only" : "performance-and-correctness",
  failures: [],
  insufficient_samples: [],
  dropped_iterations: dropped,
  unattributed_dropped_iterations: unattributedDropped,
  timeline_epoch_ms: epoch,
  flows: Object.fromEntries(Object.entries(flowCounts).map(([key, value]) => [key, value.completed])),
  flow_results: flowResults,
  phase_errors: phaseErrors,
  throughput,
  rows,
  quantiles:
    "Conservative upper-edge histograms; p95 needs 100 samples, p99 needs 1000. Correctness profiles and non-qualification phases are descriptive only.",
};
if (metadata.profile === "breakpoint") {
  let previous = timeline[0]?.target ?? 0,
    cumulative = 0;
  report.capacity_stages = [];
  for (const item of timeline) {
    const seconds = durationMs(item.duration) / 1000,
      planned = ((previous + item.target) / 2) * seconds,
      before = cumulative;
    cumulative += planned;
    previous = item.target;
    if (!/^capacity_\d+$/.test(item.name)) continue;
    const p = total(item.name),
      bad = [],
      missing = [],
      stageRows = rows.filter((r) => r.phase === item.name),
      minimum = Math.ceil(planned * slo.throughput_completion_ratio);
    if (p.dropped) bad.push("dropped-arrivals");
    if (p.hard_failures) bad.push("correctness-failure");
    if (p.starts < minimum || p.completed < minimum) bad.push("achieved-throughput");
    if (p.starts !== p.outcomes || p.completed + p.failed !== p.outcomes) bad.push("interrupted-starts");
    if (!p.requests) missing.push("no-request-outcomes");
    if (p.requests && p.request_errors / p.requests >= slo.error_rate) bad.push("request-errors");
    if (!p.outcomes) missing.push("no-journey-outcomes");
    if (p.outcomes && p.failed / p.outcomes >= slo.flow_error_rate) bad.push("journey-errors");
    if (epoch === null || unattributedDropped) missing.push("timeline-attribution-unavailable");
    if (epoch !== null && p.actual_completed < minimum) bad.push("completion-throughput");
    for (const flow of customers) {
      const c = cohorts.get(`${flow}|${item.name}`);
      if (!c || !c.starts || c.starts !== c.outcomes || c.completed + c.failed !== c.outcomes)
        bad.push(`missing-or-interrupted:${flow}`);
      if (customers.has(flow)) {
        const expected =
          scheduledCount(mix.customer, Math.floor(cumulative), flow) -
          scheduledCount(mix.customer, Math.floor(before), flow);
        if (!c || c.completed < Math.max(1, Math.ceil(expected * slo.throughput_completion_ratio)))
          bad.push(`flow-throughput:${flow}`);
      }
      if (customers.has(flow) && !stageRows.find((r) => r.flow === flow && r.kind === primaryKind(flow))?.qualified)
        missing.push(`${primaryKind(flow)}-samples:${flow}`);
    }
    for (const row of stageRows) {
      if (customers.has(row.flow) && !row.qualified) missing.push(`samples:${row.flow}:${row.kind}`);
      if (row.pass === false) bad.push(`latency:${row.flow}:${row.kind}`);
    }
    for (const row of phaseErrors.filter((r) => r.phase === item.name && !r.pass)) bad.push(`errors:${row.flow}`);
    const verdict = bad.length ? "FAIL" : missing.length ? "INCONCLUSIVE" : "PASS";
    report.capacity_stages.push({
      phase: item.name,
      verdict,
      target_journeys_per_second: item.target,
      duration_seconds: seconds,
      scheduled_starts: planned,
      achieved_starts_per_second: p.starts / seconds,
      cohort_completions_per_second: p.completed / seconds,
      actual_successful_completions_per_second: epoch === null ? null : p.actual_completed / seconds,
      starts: p.starts,
      cohort_completed: p.completed,
      actual_completed: p.actual_completed,
      interrupted_starts: Math.max(0, p.starts - p.outcomes),
      dropped: p.dropped,
      request_error_rate: p.requests ? p.request_errors / p.requests : null,
      journey_error_rate: p.outcomes ? p.failed / p.outcomes : null,
      sufficient_samples: missing.length === 0,
      failures: [...new Set(bad)],
      insufficient: [...new Set(missing)],
    });
    if (verdict === "FAIL") failures.add(`capacity:${item.name}`);
    if (verdict === "INCONCLUSIVE") insufficient.add(`capacity:${item.name}`);
  }
  report.capacity_scope =
    "Observed arrival-workload latency and throughput, with all staff correctness retained. Undersampled staff latency remains explicitly inconclusive per flow.";
  report.highest_observed_passing_stage =
    [...report.capacity_stages].reverse().find((stage) => stage.verdict === "PASS")?.phase ?? null;
  report.prior_unqualified_stages = report.capacity_stages
    .filter((stage) => stage.verdict !== "PASS")
    .map((stage) => ({ phase: stage.phase, verdict: stage.verdict }));
  report.last_passing_stage = null;
  // A later fast stage cannot certify capacity after a failed/inconclusive one.
  for (const stage of report.capacity_stages) {
    if (stage.verdict !== "PASS") break;
    report.last_passing_stage = stage.phase;
  }
}
report.verdict = failures.size ? "FAIL" : insufficient.size ? "INCONCLUSIVE" : "PASS";
report.failures = [...failures];
report.insufficient_samples = [...insufficient];
await writeFile(resolve(directory, "report.json"), JSON.stringify(report, null, 2));
const esc = (s) =>
  String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
await writeFile(
  resolve(directory, "report.html"),
  `<!doctype html><html lang="en"><meta charset="utf-8"><title>PLAYORA load report</title><style>body{font:16px system-ui;margin:3rem;max-width:90rem;background:#101916;color:#f4f1e7}td,th{padding:.6rem;text-align:left;border-bottom:1px solid #41554c}pre{overflow-wrap:anywhere;white-space:pre-wrap}</style><h1>PLAYORA · ${esc(report.verdict)}</h1><p>${esc(metadata.profile)} · ${esc(metadata.run_id)} · ${esc(metadata.capacity_label)}</p><p>${bounded ? "Bounded correctness assessment; no percentile or capacity qualification is claimed." : "Workload assessment requires 100 observations for p95 and 1000 for p99. Setup, guards and transition phases are not workload percentile cohorts."}</p><pre>${esc(report.failures.join("\n"))}</pre><p>${insufficient.size} qualification requirements lack evidence; inspect JSON for exact cohorts and stages.</p><table><tr><th>Flow</th><th>Phase</th><th>Kind</th><th>Samples</th><th>p95 ms</th><th>p99 ms</th><th>Result</th></tr>${rows.map((r) => `<tr><td>${esc(r.flow)}</td><td>${esc(r.phase)}</td><td>${esc(r.kind)}</td><td>${r.count}</td><td>${r.p95_ms.toFixed(1)}${r.p95_qualified ? "" : " (descriptive)"}</td><td>${r.p99_ms.toFixed(1)}${r.p99_qualified ? "" : " (descriptive)"}</td><td>${r.assessment === "descriptive-only" ? "DESCRIPTIVE" : r.pass === false ? "FAIL" : r.pass === true ? "PASS" : "INCONCLUSIVE"}</td></tr>`).join("")}</table></html>`,
);
console.log(`${report.verdict}: report.json and report.html written`);
if (report.verdict !== "PASS") process.exitCode = 1;
