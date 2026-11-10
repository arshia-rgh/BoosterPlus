import { sleep } from "k6";
import { withGuard, setupFingerprint } from "./lib/guard.js";
import { api } from "./lib/http.js";
import { poolMember, setPoolOrdinal } from "./lib/data.js";
import { uuid } from "./lib/ids.js";
import { authenticated, request, poll, requireValue as must, recent } from "./flows/engine.js";
import { singleProviderCreate } from "./flows/extended.js";
import { prepareTopup, awaitTopup, refundFailedShop } from "./flows/wallet.js";
import { nowpayments } from "./lib/stubs.js";
import { batchSession } from "./lib/session.js";
import { flowStarted, flowIterations, flowFailures, raceViolations, raceOutcome } from "./lib/metrics.js";

export const options = withGuard({
  scenarios: { races: { executor: "shared-iterations", vus: 1, iterations: 1, maxDuration: "15m" } },
  batch: 16,
  batchPerHost: 16,
  thresholds: { checks: ["rate==1"], lt_race_violations: ["count==0"], lt_race_outcome: ["count>=9"] },
});
export const setup = setupFingerprint;
function outcomes(responses, allowed = [200, 409]) {
  return responses.map((r) => {
    must(allowed.includes(r.status), "race status is expected");
    return r.status === 200 ? JSON.parse(String(r.body)) : null;
  });
}
function invariant(ok, label) {
  raceViolations.add(ok ? 0 : 1, { case: label });
  must(ok, "durable race invariant holds");
  raceOutcome.add(1, { case: label });
}
function runRaces() {
  setPoolOrdinal(0);
  const width = 8;
  const order = poolMember("race_order_input", "races");
  authenticated("customer", order.customer);
  const orderBody = { ...order.body, request_key: uuid() };
  const created = outcomes(
    api.batch(
      "/api/v1/orders",
      Array.from({ length: width }, () => orderBody),
      { flow: "race_order", name: "/api/v1/orders", expect: [200] },
    ),
    [200],
  );
  const orderIds = new Set(created.map((r) => r.order.id));
  invariant(orderIds.size === 1, "order-idempotency");
  const recovered = request("race_order", "GET", `/api/v1/me/order-requests/${orderBody.request_key}`, null, {
    name: "/api/v1/me/order-requests/{key}",
  });
  must(recovered.order.id === created[0].order.id, "request key recovers unique order");

  const checkout = poolMember("race_checkout", "races");
  authenticated("customer", checkout.customer);
  // Provider callbacks settle wallet funding; only the reviewed purchase token
  // can subsequently debit that wallet and settle the order.
  const fresh = prepareTopup("race_checkout", checkout);
  invariant(
    nowpayments.invoices({ attempt_id: fresh.topup_id }).json?.invoices?.length === 1,
    "provider-invoice-at-most-once",
  );
  const notice = nowpayments.pay(fresh.invoice_id, { status: "finished", deliver: "return" });
  must(notice.status === 200, "signed synthetic callback prepared");
  const replay = api.batch(
    "/api/v1/webhooks/payments/nowpayments",
    Array.from({ length: width }, () => JSON.parse(notice.json.body)),
    {
      flow: "race_callback",
      kind: "callback",
      name: "/api/v1/webhooks/payments/nowpayments",
      expect: [202],
      headers: { "x-nowpayments-sig": notice.json.signature },
    },
  );
  must(
    replay.every((r) => r.status === 202),
    "concurrent callback acknowledgements",
  );
  const funded = awaitTopup("race_callback", fresh);
  const funding = request(
    "race_checkout",
    "GET",
    `/api/v1/orders/${checkout.id}/wallet-funding?contract_id=${checkout.contract_id}`,
    null,
    { name: "/api/v1/orders/{id}/wallet-funding" },
  );
  must(funding.sufficient && !funding.frozen, "fresh wallet funding covers purchase");
  const body = {
    contract_id: checkout.contract_id,
    policy_id: funding.policy_id,
    accept_policy: true,
    wallet: true,
    funding_token: funding.funding_token,
  };
  const attempts = outcomes(
    api.batch(
      `/api/v1/orders/${checkout.id}/checkout`,
      Array.from({ length: width }, () => body),
      { flow: "race_checkout", name: "/api/v1/orders/{id}/checkout", expect: [200] },
    ),
    [200],
  );
  invariant(
    new Set(attempts.map((r) => r.id)).size === 1 && attempts.every((a) => a.state === "settled"),
    "checkout-idempotency",
  );
  const paidHistory = request("race_callback", "GET", `/api/v1/orders/${checkout.id}/payments`, null, {
    name: "/api/v1/orders/{id}/payments",
  });
  const after = request("race_callback", "GET", "/api/v1/wallet/balance", null);
  const activity = request("race_callback", "GET", "/api/v1/wallet/activity", null);
  invariant(
    paidHistory.attempts.length === 1 &&
      paidHistory.receipts.length === 1 &&
      paidHistory.receipts[0].allocated_minor === attempts[0].amount_minor &&
      Number(after.available_minor) === Number(funded.available_minor) - Number(funding.cash_minor) &&
      activity.entries.filter((entry) => entry.kind === "purchase" && entry.reference_id === checkout.id).length === 1,
    "callback-single-allocation",
  );

  const listing = poolMember("race_listings", "races");
  const listingSessions = listing.buyers.map((email) => {
    authenticated("customer", email);
    return batchSession();
  });
  must(listingSessions.length === width, "eight independent account buyers");
  const reservations = outcomes(
    api.batch(
      `/api/v1/accounts/${listing.id}/reserve`,
      Array.from({ length: width }, () => ({ ...listing.body, request_key: uuid() })),
      { flow: "race_account", name: "/api/v1/accounts/{id}/reserve", expect: [200, 409], sessions: listingSessions },
    ),
  );
  const winnerIds = new Set(reservations.filter(Boolean).map((r) => r.order.id));
  invariant(winnerIds.size === 1, "account-single-reservation");
  authenticated("customer", listing.buyers[reservations.findIndex(Boolean)]);
  const winner = request("race_account", "GET", `/api/v1/orders/${[...winnerIds][0]}`, null, {
    name: "/api/v1/orders/{id}",
  });
  must(winner.order.kind === "account", "winner is a persisted account order");

  const stock = poolMember("race_products", "races");
  const stockSessions = stock.buyers.map((email) => {
    authenticated("customer", email);
    return batchSession();
  });
  must(stockSessions.length === width, "eight independent stock buyers");
  const buys = outcomes(
    api.batch(
      `/api/v1/games/${stock.game}/shop/${stock.id}/reserve`,
      Array.from({ length: width }, () => ({ ...stock.body, request_key: uuid() })),
      {
        flow: "race_stock",
        name: "/api/v1/games/{slug}/shop/{id}/reserve",
        expect: [200, 409],
        sessions: stockSessions,
      },
    ),
  );
  const sold = buys.filter(Boolean);
  invariant(
    sold.length === Math.min(width, stock.stock) && new Set(sold.map((r) => r.order_id)).size === sold.length,
    "stock-no-oversell",
  );
  authenticated("admin");
  const stockAfter = request("race_stock", "GET", `/api/v1/admin/shop/products/${stock.id}`, null, {
    portal: "admin",
    name: "/api/v1/admin/shop/products/{id}",
  });
  must(
    stockAfter.stocks.some((s) => s.variant_key === stock.body.variant && s.reserved === sold.length),
    "persisted stock reservation count",
  );

  const draft = poolMember("race_drafts", "races");
  authenticated("admin");
  recent();
  const revisions = outcomes(
    api.batch(
      `/api/v1/admin/catalog/games/${draft.id}/save`,
      Array.from({ length: width }, () => ({ revision: draft.version, configuration: draft.definition })),
      { portal: "admin", flow: "race_draft", name: "/api/v1/admin/catalog/games/{id}/save", expect: [200, 409] },
    ),
  );
  invariant(revisions.filter(Boolean).length === 1, "optimistic-version-single-writer");
  const persisted = request("race_draft", "GET", `/api/v1/admin/catalog/games/${draft.id}`, null, {
    portal: "admin",
    name: "/api/v1/admin/catalog/games/{id}",
  });
  must(persisted.revision === draft.version + 1, "one durable draft revision");

  const booking = poolMember("race_booking", "races");
  const bookingSessions = booking.candidates.map((c) => {
    authenticated("customer", c.customer);
    return batchSession();
  });
  const paths = booking.candidates.map((c) => `/api/v1/fulfillment/${c.fulfillment_id}/bookings`);
  const proposals = outcomes(
    api.batch(
      paths[0],
      booking.candidates.map((c) => ({ ...c.body, request_key: uuid() })),
      {
        flow: "race_booking",
        name: "/api/v1/fulfillment/{id}/bookings",
        expect: [200],
        sessions: bookingSessions,
        paths,
      },
    ),
    [200],
  );
  authenticated("admin");
  recent();
  const confirmationPaths = booking.candidates.map(
    (c, i) => `/api/v1/admin/fulfillment/${c.fulfillment_id}/bookings/${proposals[i].id}/confirm`,
  );
  const confirmations = outcomes(
    api.batch(
      confirmationPaths[0],
      proposals.map((p) => ({ version: p.version, note: "Synthetic concurrent confirmation" })),
      {
        portal: "admin",
        flow: "race_booking",
        name: "/api/v1/admin/fulfillment/{id}/bookings/{booking}/confirm",
        expect: [200, 409],
        paths: confirmationPaths,
      },
    ),
  );
  invariant(confirmations.filter(Boolean).length === 1, "booking-one-slot-winner");
  let active = 0;
  for (const c of booking.candidates) {
    authenticated("customer", c.customer);
    const listing = request("race_booking", "GET", `/api/v1/fulfillment/${c.fulfillment_id}/bookings`, null, {
      name: "/api/v1/fulfillment/{id}/bookings",
    });
    active += listing.items.filter((b) => b.state === "confirmed").length;
  }
  must(active === 1, "one durable confirmed booking across competing orders");

  const supplier = poolMember("race_supplier", "races");
  authenticated("admin");
  recent();
  const supplierPath = `/api/v1/admin/orders/${supplier.id}/shop/supplier`;
  const supplierBefore = request("race_supplier", "GET", supplierPath, null, {
    portal: "admin",
    name: "/api/v1/admin/orders/{id}/shop/supplier",
  });
  must(
    supplierBefore.connection === "nexus-production" &&
      supplierBefore.resolution.can_claim_manual &&
      supplierBefore.attempts.length === 1 &&
      supplierBefore.attempts[0].id === supplier.attempt_id,
    "confirmed funding refusal may be handled manually",
  );
  singleProviderCreate(supplierBefore.connection, supplier.attempt_id, 0);
  const input = {
    version: supplierBefore.version,
    order_version: supplierBefore.resolution.order_version,
    action: "claim_manual",
    note: "Synthetic staff accepts the isolated delivery",
    proof_message_id: "",
  };
  const claims = api.batch(
    supplierPath + "/resolve",
    Array.from({ length: width }, () => ({ ...input, request_id: uuid() })),
    {
      portal: "admin",
      flow: "race_supplier",
      name: "/api/v1/admin/orders/{id}/shop/supplier/resolve",
      expect: [202, 409],
    },
  );
  invariant(
    claims.every((r) => [202, 409].includes(r.status)) && claims.filter((r) => r.status === 202).length === 1,
    "one-staff-claim-for-refused-purchase",
  );
  const options = { portal: "admin", name: "/api/v1/admin/orders/{id}/shop/supplier" };
  const claimed = request("race_supplier", "GET", supplierPath, null, options);
  must(
    claimed.resolution.state === "processing" && claimed.resolution.can_fail && claimed.attempts.length === 1,
    "single claim left the supplier attempt intact",
  );
  const recipient = request(
    "race_supplier",
    "POST",
    supplierPath + "/recipient",
    {},
    { ...options, name: "/api/v1/admin/orders/{id}/shop/supplier/recipient" },
  );
  must(
    recipient.order_id === supplier.id &&
      recipient.fields.some((f) => f.id === "player_id" && f.value === "synthetic-player"),
    "claimed operator revealed the synthetic recipient",
  );
  const message = "Synthetic order cannot be delivered";
  must(
    request(
      "race_supplier",
      "POST",
      supplierPath + "/resolve",
      {
        version: claimed.version,
        order_version: claimed.resolution.order_version,
        request_id: uuid(),
        action: "fail",
        note: "Synthetic staff recorded the provider refusal",
        customer_message: message,
        proof_message_id: "",
        accept_uncertain: claimed.resolution.uncertain_outcome,
      },
      { ...options, name: options.name + "/resolve", expect: [202] },
    ).accepted,
    "staff failure recorded",
  );
  authenticated("customer", supplier.customer);
  const customer = request("race_supplier", "GET", `/api/v1/orders/${supplier.id}/shop`, null, {
    name: "/api/v1/orders/{id}/shop",
  });
  must(
    customer.state === "failed" && customer.supplier?.failure_message === message && customer.note === message,
    "customer sees the chosen failure reason",
  );
  singleProviderCreate(supplierBefore.connection, supplier.attempt_id, 0);
  refundFailedShop("race_supplier", supplier.id, supplier.customer);
  sleep(1);
}
export default function () {
  const tags = { flow: "races", phase: "main" };
  flowStarted.add(1, tags);
  let failed = false;
  try {
    runRaces();
  } catch (_error) {
    failed = true;
    throw new Error("Required concurrency invariant failed; inspect metrics");
  } finally {
    flowFailures.add(failed, tags);
    if (!failed) flowIterations.add(1, tags);
  }
}
export function handleSummary(data) {
  return { [`${__ENV.LT_RESULTS_DIR}/summary.json`]: JSON.stringify(data) };
}
