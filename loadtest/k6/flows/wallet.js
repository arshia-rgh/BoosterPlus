// Current wallet funding and purchase protocol. Provider callbacks fund the
// wallet; they never pay an order until its reviewed funding token is submitted.
import { authenticated, recent, request, poll, requireValue as must } from "./engine.js";
import { nowpayments } from "../lib/stubs.js";
import { uuid } from "../lib/ids.js";
import { checkoutReady } from "../lib/metrics.js";

export function prepareTopup(flow, p) {
  const start = Date.now();
  const funding = request(flow, "GET", `/api/v1/orders/${p.id}/wallet-funding?contract_id=${p.contract_id}`, null, {
    name: "/api/v1/orders/{id}/wallet-funding",
  });
  const wallet = request(flow, "GET", "/api/v1/wallet", null);
  must(wallet.funding_available && wallet.funding_policy?.id, "wallet funding is available under published terms");
  const amount = String(Math.max(Number(funding.total_minor), Number(wallet.settings.min_topup_minor)));
  const topup = request(flow, "POST", "/api/v1/wallet/topups", {
    request_key: uuid(),
    policy_id: wallet.funding_policy.id,
    settings_version: wallet.settings.version,
    amount_minor: amount,
  });
  poll(
    flow,
    `/api/v1/wallet?topup=${topup.id}`,
    (v) => v.topups.some((t) => t.id === topup.id && t.state === "awaiting_payment" && t.checkout_url),
    { name: "/api/v1/wallet" },
    30,
  );
  const invoice = nowpayments.invoices({ attempt_id: topup.id });
  must(invoice.status === 200 && invoice.json?.invoices?.length === 1, "one invoice for this wallet top-up");
  // Historical metric name now measures hosted wallet funding instruction readiness.
  checkoutReady.add(Date.now() - start, { flow });
  return {
    topup_id: topup.id,
    attempt_id: topup.id,
    invoice_id: invoice.json.invoices[0].id,
    balance_before: wallet.available_minor,
    amount_minor: amount,
  };
}
export function awaitTopup(flow, fresh) {
  const wallet = poll(
    flow,
    `/api/v1/wallet?topup=${fresh.topup_id}`,
    (v) => v.topups.some((t) => t.id === fresh.topup_id && t.state === "settled"),
    { name: "/api/v1/wallet" },
    120,
  );
  must(
    Number(wallet.available_minor) === Number(fresh.balance_before) + Number(fresh.amount_minor),
    "settled top-up credits its exact USD amount once",
  );
  return wallet;
}
export function settleCheckout(flow, p) {
  const funding = request(flow, "GET", `/api/v1/orders/${p.id}/wallet-funding?contract_id=${p.contract_id}`, null, {
    name: "/api/v1/orders/{id}/wallet-funding",
  });
  must(
    funding.sufficient && !funding.frozen && funding.contract_id === p.contract_id,
    "reviewed wallet covers exact contract",
  );
  const attempt = request(
    flow,
    "POST",
    `/api/v1/orders/${p.id}/checkout`,
    {
      contract_id: p.contract_id,
      policy_id: funding.policy_id,
      accept_policy: true,
      wallet: true,
      funding_token: funding.funding_token,
    },
    { name: "/api/v1/orders/{id}/checkout" },
  );
  must(attempt.order_id === p.id && attempt.state === "settled", "wallet purchase settled exact order");
  return attempt;
}

// Uses the existing failed-supplier race fixture; no additional purchase or
// provider transfer is needed to exercise the separate refund decision.
export function refundFailedShop(flow, orderID, customerEmail) {
  authenticated("customer", customerEmail);
  const before = request(flow, "GET", "/api/v1/wallet/balance", null);
  authenticated("owner");
  recent();
  const path = `/api/v1/admin/orders/${orderID}/wallet-refund`;
  const options = { portal: "admin", name: "/api/v1/admin/orders/{id}/wallet-refund" };
  const review = request(flow, "GET", path, null, options);
  must(
    review.eligible && review.quote && Number(review.quote.remaining_minor) > 0,
    "failed shop has an exact refundable wallet amount",
  );
  const body = {
    request_key: uuid(),
    order_version: review.order_version,
    delivery_version: review.delivery_version,
    remaining_minor: review.quote.remaining_minor,
    review_token: review.quote.review_token,
    reason: "Synthetic isolated failed-shop refund review.",
  };
  request(flow, "POST", path, { ...body, review_token: "stale" }, { ...options, expect: [409] });
  const refund = request(flow, "POST", path, body, options);
  must(refund.state === "confirmed" && refund.wallet_credit?.entry_id, "failed-shop refund posted to wallet");
  const replay = request(flow, "POST", path, body, options);
  must(
    replay.id === refund.id && replay.wallet_credit?.entry_id === refund.wallet_credit.entry_id,
    "failed-shop refund replay preserves one credit",
  );
  const closed = request(flow, "GET", path, null, options);
  must(!closed.eligible && closed.quote.remaining_minor === "0", "refund exhausts the exact remaining cap");
  authenticated("customer", customerEmail);
  const after = request(flow, "GET", "/api/v1/wallet/balance", null);
  must(
    Number(after.available_minor) === Number(before.available_minor) + Number(refund.wallet_credit.cash_minor) &&
      Number(after.promo_available_minor) ===
        Number(before.promo_available_minor) + Number(refund.wallet_credit.promo_minor),
    "failed-shop refund restores exact original wallet sources once",
  );
  const failed = request(flow, "GET", `/api/v1/orders/${orderID}/shop`, null, { name: "/api/v1/orders/{id}/shop" });
  must(failed.state === "failed", "refund does not fabricate a successful delivery");
}
