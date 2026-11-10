import { withGuard, setupFingerprint, assertIsolated } from "./lib/guard.js";
import { CFG, PROFILE } from "./lib/config.js";
import { setPoolOrdinal } from "./lib/data.js";
import { lifecycleFlows as baseFlows } from "./flows/lifecycle.js";
import * as extended from "./flows/extended-lifecycle.js";
import { faultFlows } from "./flows/faults.js";
import { shopRoutingLifecycle } from "./flows/shop-routing.js";
import { supplierAdminLifecycle, contentAdminLifecycle } from "./flows/supplier-admin.js";
import { videoLifecycle } from "./flows/video.js";
import { walletLifecycle, boosterPayLifecycle } from "./flows/wallet-lifecycle.js";
import { flowStarted, flowIterations, flowFailures, journeyDuration } from "./lib/metrics.js";

const definition = JSON.parse(open(`${__ENV.LT_ROOT}/config/lifecycle.json`));
const lifecycleFlows = {
  ...baseFlows,
  lifecycle_video: videoLifecycle,
  lifecycle_wallet: walletLifecycle,
  lifecycle_booster_pay: boosterPayLifecycle,
  ...faultFlows,
  lifecycle_supplier_admin: supplierAdminLifecycle,
  lifecycle_shop_routing: shopRoutingLifecycle,
  lifecycle_content_admin: contentAdminLifecycle,
};
for (const [name, flow] of Object.entries(definition.flows))
  if (flow.implementation === "k6/flows/extended-lifecycle.js") lifecycleFlows[name] = extended[flow.function];
const selected = definition.profiles[CFG.profile];
if (!Array.isArray(selected) || !selected.length || PROFILE.kind !== "lifecycle")
  throw new Error("Unknown lifecycle profile");
if (selected.some((name) => typeof lifecycleFlows[name] !== "function"))
  throw new Error("Lifecycle implementation is missing");
const thresholds = { checks: ["rate==1"], lt_flow_failed: ["rate==0"] };
if (selected.includes("lifecycle_video")) thresholds["lt_scan_ready_ms{flow:lifecycle_video}"] = ["max<120000"];
for (const flow of selected) {
  thresholds[`lt_flow_started{flow:${flow}}`] = ["count==1"];
  thresholds[`lt_flow_iterations{flow:${flow}}`] = ["count==1"];
  thresholds[`lt_flow_failed{flow:${flow}}`] = ["rate==0"];
}
export const options = withGuard({
  scenarios: {
    lifecycle: {
      executor: "shared-iterations",
      vus: 1,
      iterations: 1,
      maxDuration: PROFILE.maxDuration,
      gracefulStop: "0s",
    },
  },
  thresholds,
});
export function setup() {
  assertIsolated("Lifecycle suite");
  if (["lifecycle-finance", "lifecycle-manual"].includes(CFG.profile) && __ENV.LT_ALLOW_STUB_PAYOUTS !== "1")
    throw new Error("Explicit stub payout opt-in required");
  if (CFG.profile === "lifecycle-manual" && __ENV.LT_ALLOW_ISOLATED_MANUAL_RECORDS !== "1")
    throw new Error("Explicit synthetic manual-record opt-in required");
  if (CFG.profile === "lifecycle-erasure" && __ENV.LT_ALLOW_ISOLATED_ERASURE !== "1")
    throw new Error("Explicit synthetic erasure opt-in required");
  return setupFingerprint();
}
export default function () {
  let anyFailed = false;
  for (const flow of selected) {
    const tags = { flow, phase: "functional" };
    setPoolOrdinal(0, flow);
    flowStarted.add(1, tags);
    const start = Date.now();
    let failed = false;
    try {
      if (lifecycleFlows[flow]() !== true) throw new Error("Lifecycle did not complete");
      flowIterations.add(1, tags);
    } catch (_error) {
      failed = true;
      anyFailed = true;
      // Deliberately omit error/response bodies: identity workflows carry codes.
    } finally {
      flowFailures.add(failed, tags);
      journeyDuration.add(Date.now() - start, tags);
    }
  }
  if (anyFailed) throw new Error("Lifecycle invariant failed; inspect per-flow checks and metrics");
}
export function handleSummary(data) {
  return { [`${__ENV.LT_RESULTS_DIR}/summary.json`]: JSON.stringify(data) };
}
