// Phase tagging: every request is tagged with the profile phase it ran in, so
// thresholds and analysis can evaluate windows (pre, spike, recovery_tail, ...).
import exec from "k6/execution";
import { PROFILE } from "./config.js";
import { durationMs, phaseFor, windows } from "./core/phase-core.js";

const spans = windows(PROFILE.timeline ?? []);
/** @type {Record<string, number>} scenario name -> startTime offset (ms) */
const offsets = {};

/** Called by scenarios.js while building options (init context, every VU). */
export function registerScenarioOffset(name, startTime) {
  offsets[name] = durationMs(startTime ?? "0s");
}

/** Elapsed milliseconds on the profile timeline. */
export function elapsedMs() {
  try {
    const scenario = exec.scenario;
    return Date.now() - scenario.startTime + (offsets[scenario.name] ?? 0);
  } catch (_error) {
    return 0; // setup/teardown/handleSummary
  }
}

/** Current phase name for request tags. */
export function currentPhase() {
  if (spans.length === 0) return "main";
  return phaseFor(spans, elapsedMs());
}

/** Exported for profiles that need the absolute timeline (e.g. recovery windows). */
export function timeline() {
  return spans;
}
