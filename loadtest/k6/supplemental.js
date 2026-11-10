import { sleep } from "k6";
import { withGuard, setupFingerprint } from "./lib/guard.js";
import { CFG } from "./lib/config.js";
import { setPoolOrdinal, poolMember } from "./lib/data.js";
import { api } from "./lib/http.js";
import { anonymous, refreshAnonymousCsrf } from "./lib/session.js";
import { authenticated, request, poll, requireValue as must } from "./flows/engine.js";
import { nowpayments } from "./lib/stubs.js";
import { priceSync, reconcilePayment } from "./flows/extended.js";
import { currentPhase } from "./lib/phases.js";
import { flowStarted, flowIterations, flowFailures } from "./lib/metrics.js";
import { uuid } from "./lib/ids.js";
import { awaitTopup, settleCheckout } from "./flows/wallet.js";
export const options = withGuard({
  scenarios: { supplemental: { executor: "shared-iterations", vus: 1, iterations: 1, maxDuration: "15m" } },
  thresholds: { checks: ["rate==1"], lt_flow_failed: ["rate==0"], lt_flow_iterations: ["count>0"] },
});
export const setup = setupFingerprint;
export default function () {
  setPoolOrdinal(0);
  const tags = { flow: CFG.profile, phase: currentPhase() };
  flowStarted.add(1, tags);
  let failed = false;
  try {
    if (CFG.profile === "worker-drain") {
      reconcilePayment();
      priceSync();
    } else if (CFG.profile === "rate-limits") {
      const p = poolMember("rate_limit", "rate_limits");
      anonymous("customer");
      let throttled = 0;
      const body = { email: p.email, purpose: "login", accept_terms: true, terms_version: __ENV.LT_ENV_MARKER };
      for (let i = 0; i < 2; i++) {
        const r = api.post("/api/v1/auth/portals/customer/email/request", body, {
          flow: "rate_limits",
          step: "burst",
          name: "/api/v1/auth/portals/{portal}/email/request",
          expect: [202, 429],
        });
        must(r.ok, "rate limit response classified");
        if (r.res.status === 429) {
          throttled++;
          must(Boolean(r.res.headers["Retry-After"]), "rate limit retry advice present");
        }
      }
      must(throttled > 0, "bounded burst reaches cooldown");
      sleep(121);
      refreshAnonymousCsrf("customer");
      must(
        api.post("/api/v1/auth/portals/customer/email/request", body, {
          flow: "rate_limits",
          step: "recovery",
          name: "/api/v1/auth/portals/{portal}/email/request",
          expect: [202],
        }).ok,
        "rate limit recovers after cooldown",
      );
    } else if (CFG.profile === "resilience") {
      const p = poolMember("uncertain_checkout", "resilience");
      authenticated("customer", p.customer);
      must(
        nowpayments.config({ invoice_failure: "timeout_after_create" }).status === 200,
        "controlled provider fault enabled",
      );
      try {
        const wallet = request("resilience", "GET", "/api/v1/wallet", null);
        must(wallet.funding_available && wallet.funding_policy, "wallet funding terms available");
        const funding = request(
          "resilience",
          "GET",
          `/api/v1/orders/${p.id}/wallet-funding?contract_id=${p.contract_id}`,
          null,
          {
            name: "/api/v1/orders/{id}/wallet-funding",
          },
        );
        const amount = String(Math.max(Number(wallet.settings.min_topup_minor), Number(funding.shortfall_minor)));
        const body = {
          request_key: uuid(),
          amount_minor: amount,
          policy_id: wallet.funding_policy.id,
          settings_version: wallet.settings.version,
        };
        const a = request("resilience", "POST", "/api/v1/wallet/topups", body);
        poll(
          "resilience",
          `/api/v1/wallet?topup=${a.id}`,
          (r) => r.topups.some((x) => x.id === a.id && x.state === "uncertain"),
          { name: "/api/v1/wallet" },
          90,
        );
        const again = request("resilience", "POST", "/api/v1/wallet/topups", body);
        must(again.id === a.id, "uncertain top-up replay preserves the same request");
        const invoices = nowpayments.invoices({ attempt_id: a.id });
        must(invoices.status === 200 && invoices.json?.invoices?.length === 1, "uncertain invoice created once");
        const invoice = invoices.json.invoices[0];
        const notice = nowpayments.pay(invoice.id, { status: "finished", deliver: "push", duplicates: 2 });
        must(
          notice.status === 200 &&
            notice.json?.callback_statuses?.length === 2 &&
            notice.json.callback_statuses.every((s) => s === 202),
          "recovery callbacks accepted",
        );
        awaitTopup("resilience", { topup_id: a.id, amount_minor: amount, balance_before: wallet.available_minor });
        settleCheckout("resilience", p);
        must(
          nowpayments.stats({ attempt_id: a.id }).json?.counters?.[`invoice:${a.id}`] === 1,
          "recovery never creates another invoice",
        );
      } finally {
        must(nowpayments.config({ invoice_failure: "" }).status === 200, "provider fault removed");
      }
      reconcilePayment();
    } else throw new Error("Unknown supplemental profile");
  } catch (_error) {
    failed = true;
    throw new Error("Supplemental invariant failed; inspect metrics");
  } finally {
    flowFailures.add(failed, tags);
    if (!failed) flowIterations.add(1, tags);
  }
}
export function handleSummary(data) {
  return { [`${__ENV.LT_RESULTS_DIR}/summary.json`]: JSON.stringify(data) };
}
