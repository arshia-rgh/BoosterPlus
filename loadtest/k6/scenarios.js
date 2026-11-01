import { MIX, PROFILE, SLO, CFG } from "./lib/config.js";
import { durationMs } from "./lib/core/phase-core.js";
import { registerScenarioOffset } from "./lib/phases.js";

export function sequence(weights) {
  // Interleave an integer-weight schedule. Global iteration rank, rather than
  // randomness or a VU-local counter, determines fixture ownership.
  const values = Object.entries(weights);
  const output = [];
  for (let round = 0; round < Math.max(...values.map(([, w]) => w)); round++)
    for (const [name, weight] of values) if (round < weight) output.push(name);
  return output;
}
export function selection(weights, iteration) {
  const schedule = sequence(weights);
  const position = iteration % schedule.length;
  const flow = schedule[position];
  const ordinal =
    Math.floor(iteration / schedule.length) * weights[flow] +
    schedule.slice(0, position).filter((x) => x === flow).length;
  return { flow, ordinal };
}
export function thresholds() {
  /** @type {Record<string, any[]>} */
  const limits = {
    checks: ["rate==1"],
    lt_flow_failed: [`rate<${SLO.flow_error_rate}`],
    lt_pool_exhausted: ["count==0"],
    lt_skipped: ["count==0"],
    lt_auth_lost: ["count==0"],
    lt_race_violations: ["count==0"],
    dropped_iterations: ["count==0"],
    "http_req_failed{kind:api}": [`rate<${SLO.error_rate}`],
  };
  // Percentile gates belong to the streaming analyzer, which requires enough
  // observations in the declared steady/recovery/capacity cohorts. k6 enforces
  // correctness, completion, safety and absolute business deadlines here.
  for (const flow of Object.keys({ ...MIX.customer, ...MIX.admin, ...MIX.booster })) {
    const slo = SLO.per_flow[flow];
    limits[`lt_flow_iterations{flow:${flow}}`] = ["count>0"];
    limits[`lt_flow_failed{flow:${flow}}`] = [`rate<${slo.error_rate}`];
  }
  const selected = new Set(Object.keys({ ...MIX.customer, ...MIX.admin, ...MIX.booster }));
  /** @type {Array<[string, string, string[]]>} */
  const deadlines = [
    ["lt_checkout_ready_ms", "checkout", ["checkout", "payment", "payment_signals", "worker", "finance"]],
    ["lt_paid_visible_ms", "payment", ["payment"]],
    ["lt_scan_ready_ms", "media", ["media"]],
    ["lt_supplier_delivered_ms", "supplier", ["supplier_purchase", "fazercards_purchase"]],
    ["lt_email_code_ms", "signin", ["signin"]],
  ];
  for (const [metric, key, flows] of deadlines)
    if (flows.some((flow) => selected.has(flow))) limits[metric] = [`max<${SLO.end_to_end_ms[key]}`];
  if (CFG.profile === "breakpoint") {
    const abortOnErrors = { threshold: "rate<0.20", abortOnFail: true, delayAbortEval: "30s" };
    limits["http_req_failed{kind:api}"] = [abortOnErrors];
    if (selected.has("video_playback")) limits["http_req_failed{flow:video_playback,kind:stream}"] = [abortOnErrors];
  }
  return limits;
}
export function scenarios() {
  if (CFG.profile === "smoke")
    return {
      smoke: {
        executor: "shared-iterations",
        exec: "smoke",
        vus: 1,
        iterations: 1,
        maxDuration: "30m",
        gracefulStop: "3m",
      },
    };
  const duration = PROFILE.timeline.reduce((sum, p) => sum + durationMs(p.duration), 0) + "ms";
  const result = {
    customer: {
      executor: "ramping-arrival-rate",
      exec: "customer",
      startRate: PROFILE.timeline[0].target,
      timeUnit: "1s",
      preAllocatedVUs: PROFILE.preAllocatedVUs,
      maxVUs: PROFILE.maxVUs,
      stages: PROFILE.timeline.map((p) => ({ duration: p.duration, target: p.target })),
      gracefulStop: PROFILE.gracefulStop,
    },
    admin: {
      executor: "constant-vus",
      exec: "admin",
      vus: PROFILE.staffVUs,
      duration,
      gracefulStop: PROFILE.gracefulStop,
    },
    booster: {
      executor: "constant-vus",
      exec: "booster",
      vus: PROFILE.staffVUs,
      duration,
      gracefulStop: PROFILE.gracefulStop,
    },
  };
  if (!Object.keys(MIX.admin).length) delete result.admin;
  if (!Object.keys(MIX.booster).length) delete result.booster;
  for (const name of Object.keys(result)) registerScenarioOffset(name, "0s");
  return result;
}
