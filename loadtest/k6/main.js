import { withGuard, setupFingerprint } from "./lib/guard.js";
import exec from "k6/execution";
import { sleep } from "k6";
import { MIX } from "./lib/config.js";
import { journeys } from "./flows/journeys.js";
import { selection, scenarios, thresholds } from "./scenarios.js";
import { setPoolOrdinal } from "./lib/data.js";
import {
  flowStarted,
  timelineEpoch,
  flowIterations,
  flowFailures,
  journeyDuration,
  poolExhausted,
  skipped,
  authLost,
  raceViolations,
} from "./lib/metrics.js";
import { currentPhase } from "./lib/phases.js";
import { think } from "./lib/think.js";

export const options = withGuard({
  scenarios: scenarios(),
  thresholds: thresholds(),
  summaryTrendStats: ["avg", "min", "med", "max", "p(95)", "p(99)"],
  setupTimeout: "2m",
});
export function setup() {
  return setupFingerprint();
}
function run(flow, ordinal) {
  setPoolOrdinal(ordinal, flow);
  // Emit explicit zeroes so correctness thresholds are never absent.
  for (const metric of [poolExhausted, skipped, authLost, raceViolations]) metric.add(0);
  const start = Date.now();
  const tags = { flow, phase: currentPhase() };
  flowStarted.add(1, tags);
  let failed = false;
  try {
    if (!journeys[flow]) throw new Error("Missing executable journey");
    journeys[flow]();
  } catch (_error) {
    failed = true;
  } finally {
    flowFailures.add(failed, tags);
    journeyDuration.add(Date.now() - start, tags);
    if (!failed) flowIterations.add(1, tags);
  }
  if (failed)
    throw new Error(
      `Required journey failed: ${flow}. See bounded metrics; response bodies and secrets are not logged.`,
    );
}
const timelineRecorded = {};
function recordTimeline() {
  if (!timelineRecorded[exec.scenario.name]) {
    timelineEpoch.add(exec.scenario.startTime, { scenario: exec.scenario.name });
    timelineRecorded[exec.scenario.name] = true;
  }
}
function population(weights) {
  recordTimeline();
  const { flow, ordinal } = selection(weights, exec.scenario.iterationInTest);
  try {
    run(flow, ordinal);
  } finally {
    // Failed journeys must obey the same fixture-budget pacing.
    sleep(weights === MIX.customer ? 1 : 15);
    think(2, 6);
  }
}
export function customer() {
  population(MIX.customer);
}
export function admin() {
  population(MIX.admin);
}
export function booster() {
  population(MIX.booster);
}
export function smoke() {
  recordTimeline();
  let failed = false;
  for (const flow of Object.keys({ ...MIX.customer, ...MIX.admin, ...MIX.booster })) {
    try {
      run(flow, 0);
    } catch (_error) {
      failed = true;
    }
  }
  if (failed) throw new Error("One or more required smoke journeys failed; see flow metrics");
}
export function handleSummary(data) {
  return { [`${__ENV.LT_RESULTS_DIR}/summary.json`]: JSON.stringify(data) };
}
