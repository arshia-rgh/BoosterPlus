// Custom metrics shared by flows, races, workers and thresholds. Names are
// stable API: config/slo.json and analysis/*.mjs refer to them.
import { Counter, Gauge, Rate, Trend } from "k6/metrics";

// End-to-end latencies (milliseconds unless suffixed _s).
export const checkoutReady = new Trend("lt_checkout_ready_ms", true);
export const paidVisible = new Trend("lt_paid_visible_ms", true);
export const chatVisible = new Trend("lt_chat_visible_ms", true);
export const emailCode = new Trend("lt_email_code_ms", true);
export const scanReady = new Trend("lt_scan_ready_ms", true);
export const supplierDelivered = new Trend("lt_supplier_delivered_ms", true);
export const newsPublishLag = new Trend("lt_news_publish_lag_s");
export const fanoutDrain = new Trend("lt_fanout_drain_s");
export const journeyDuration = new Trend("lt_journey_ms", true);

// Classification counters (tagged by flow/bucket/portal).
export const throttled = new Counter("lt_throttled");
export const upstreamErrors = new Counter("lt_upstream_errors");
export const timeouts = new Counter("lt_timeouts");
export const unexpectedStatus = new Counter("lt_unexpected_status");
export const authLost = new Counter("lt_auth_lost");
export const reauth = new Counter("lt_reauth");
export const poolExhausted = new Counter("lt_pool_exhausted");
export const skipped = new Counter("lt_skipped");
export const timelineEpoch = new Gauge("lt_timeline_epoch_ms");
export const flowStarted = new Counter("lt_flow_started");
export const flowIterations = new Counter("lt_flow_iterations");
export const flowFailures = new Rate("lt_flow_failed");

// Races.
export const raceViolations = new Counter("lt_race_violations");
export const raceOutcome = new Counter("lt_race_outcome");

// Operations sampler (in-band, from /api/v1/admin/operations and /admin/jobs).
export const opsJobsFailed = new Gauge("ops_jobs_failed");
export const opsOldestRunnable = new Gauge("ops_oldest_runnable_s");
export const opsRunnable = new Gauge("ops_jobs_runnable");
