import { sleep } from "k6";
import { api } from "../lib/http.js";
import { catalog, poolMember } from "../lib/data.js";
import { uuid } from "../lib/ids.js";
import { nowpayments, nexus, fazercards } from "../lib/stubs.js";
import { authenticated, request, poll, requireValue as must, recent } from "./engine.js";
import { supplierDelivered, fanoutDrain, paidVisible, checkoutReady } from "../lib/metrics.js";
export function prepareCheckout(flow, p) {
  const start = Date.now();
  const attempt = request(
    flow,
    "POST",
    `/api/v1/orders/${p.id}/checkout`,
    { contract_id: p.contract_id, policy_id: catalog().payment_policy.id, accept_policy: true },
    { name: "/api/v1/orders/{id}/checkout" },
  );
  must(attempt.order_id === p.id, "fresh checkout belongs to fixture order");
  poll(
    flow,
    `/api/v1/orders/${p.id}/payments`,
    (r) => r.attempts.some((a) => a.id === attempt.id && a.checkout_url),
    { name: "/api/v1/orders/{id}/payments" },
    30,
  );
  const invoice = nowpayments.invoices({ attempt_id: attempt.id });
  must(invoice.json?.invoices?.length === 1, "one fresh hosted invoice");
  checkoutReady.add(Date.now() - start, { flow });
  return { invoice_id: invoice.json.invoices[0].id, attempt_id: attempt.id };
}
export function supplierPurchase() {
  return buySupplier("supplier_purchase", "supplier_reservable");
}
export function fazerPurchase() {
  return buySupplier("fazercards_purchase", "fazercards_reservable");
}
function buySupplier(flow, pool) {
  const p = poolMember(pool, flow);
  authenticated("customer", p.customer);
  const base = `/api/v1/games/${p.game}/shop/${p.id}`;
  const quote = request(
    flow,
    "POST",
    base + "/quote",
    { release_id: p.release_id, quantity: p.quantity },
    { name: "/api/v1/games/{slug}/shop/{id}/quote" },
  );
  must(quote.product_id === p.id, "supplier quote product binding");
  const order = request(
    flow,
    "POST",
    base + "/supplier-reserve",
    {
      request_key: uuid(),
      quote_id: quote.id,
      expected_amount: quote.amount_minor,
      terms_version: __ENV.LT_ENV_MARKER,
      accept_terms: true,
      recipient: p.recipient,
    },
    { name: "/api/v1/games/{slug}/shop/{id}/supplier-reserve" },
  );
  const detail = request(flow, "GET", `/api/v1/orders/${order.order_id}`, null, {
    name: "/api/v1/orders/{id}",
  });
  const attempt = request(
    flow,
    "POST",
    `/api/v1/orders/${order.order_id}/checkout`,
    { contract_id: detail.contract.id, policy_id: catalog().payment_policy.id, accept_policy: true },
    { name: "/api/v1/orders/{id}/checkout" },
  );
  poll(
    flow,
    `/api/v1/orders/${order.order_id}/payments`,
    (r) => r.attempts.some((a) => a.checkout_url),
    { name: "/api/v1/orders/{id}/payments" },
    30,
  );
  const invoice = nowpayments.invoices({ attempt_id: attempt.id });
  must(invoice.json?.invoices?.length === 1, "supplier order has one invoice");
  const start = Date.now();
  must(
    nowpayments.pay(invoice.json.invoices[0].id, { status: "finished", deliver: "push" }).status === 200,
    "synthetic supplier order funded",
  );
  const delivered = poll(
    flow,
    `/api/v1/orders/${order.order_id}/shop`,
    (r) => r.supplier?.state === "completed",
    { name: "/api/v1/orders/{id}/shop" },
    120,
  );
  must(delivered.order_id === order.order_id, "supplier delivery order binding");
  supplierDelivered.add(Date.now() - start, { flow });
  authenticated("admin");
  const view = request(flow, "GET", `/api/v1/admin/orders/${order.order_id}/shop/supplier`, null, {
    portal: "admin",
    name: "/api/v1/admin/orders/{id}/shop/supplier",
  });
  must(
    view.connection === p.connection && view.attempts?.length === 1 && view.attempts[0].provider_id,
    "one completed purchase on the chosen provider",
  );
  const purchase = view.attempts[0];
  if (p.connection === "nexus-production") {
    supplierSignals(flow, "nexus-production", purchase.provider_id);
    const absent = api.send("POST", "/api/v1/webhooks/suppliers/nexus-sandbox", "{}", {
      flow,
      step: "inactive_sandbox",
      name: "/api/v1/webhooks/suppliers/nexus-sandbox",
      kind: "callback",
      expect: [404],
      headers: { "Content-Type": "application/json" },
    });
    must(absent.ok, "inactive sandbox connection is absent");
  }
  singleProviderCreate(p.connection, purchase.id, 1);
}
export function singleProviderCreate(connection, attempt, orders) {
  const n = nexus.stats({ reference: attempt }),
    f = fazercards.stats(attempt);
  must(n.status === 200 && f.status === 200, "both private provider counters available");
  const [chosen, other] = connection === "fazercards-production" ? [f.json, n.json] : [n.json, f.json];
  must(
    chosen.orders === orders &&
      chosen.counters[`create:${attempt}`] === 1 &&
      other.orders === 0 &&
      other.counters[`create:${attempt}`] === 0,
    "one create request and no cross-provider fallback for this reference",
  );
  return chosen;
}
function supplierSignals(flow, connection, providerID) {
  const native = connection === "fazercards-production";
  const fixture = native ? fazercards : nexus;
  const valid = fixture.signal(providerID, false),
    invalid = fixture.signal(providerID, true);
  must(
    valid.status === 200 && invalid.status === 200 && invalid.json.raw_body === valid.json.raw_body,
    "authentic and corrupted signatures bind identical fixture bytes",
  );
  for (const { signal, status } of [
    { signal: invalid, status: 403 },
    { signal: valid, status: 204 },
    { signal: valid, status: 204 },
  ]) {
    const path = "/api/v1/webhooks/suppliers/" + connection;
    const result = api.send("POST", path, signal.json.raw_body, {
      flow,
      step: "signed_status_hint",
      name: path,
      kind: "callback",
      expect: [status],
      headers: { "Content-Type": "application/json", [native ? "X-Webhook-Signature" : "Sign"]: signal.json.signature },
    });
    must(result.ok, "server validated signature or acknowledged exact duplicate");
  }
}
export function supplierReconciliation() {
  const flow = "supplier_reconciliation",
    p = poolMember("supplier_reconciliation", flow);
  authenticated("admin");
  recent();
  const path = `/api/v1/admin/orders/${p.id}/shop/supplier`,
    options = { portal: "admin", name: "/api/v1/admin/orders/{id}/shop/supplier" };
  const before = request(flow, "GET", path, null, options);
  must(
    before.connection === "fazercards-production" &&
      before.state === "pending" &&
      before.attempts.length === 1 &&
      before.attempts[0].id === p.attempt_id &&
      before.attempts[0].provider_id === p.provider_id,
    "verified native pending order",
  );
  const first = singleProviderCreate(before.connection, p.attempt_id, 1);
  const diagnostic = request(
    flow,
    "POST",
    path + "/diagnostics",
    { attempt_id: p.attempt_id },
    { ...options, name: options.name + "/diagnostics" },
  );
  must(
    diagnostic.attempt_id === p.attempt_id && Array.isArray(diagnostic.responses),
    "diagnostics bound to native attempt",
  );
  must(fazercards.complete(p.provider_id).status === 200, "existing native order status changed at private simulator");
  supplierSignals(flow, before.connection, p.provider_id);
  must(
    request(flow, "POST", path + "/check", {}, { ...options, name: options.name + "/check", expect: [202] }).accepted,
    "GET-only supplier check queued",
  );
  const after = poll(flow, path, (v) => v.state === "completed", options, 120);
  must(
    after.attempts.length === 1 && after.attempts[0].id === p.attempt_id,
    "reconciliation retained single native attempt",
  );
  const last = singleProviderCreate(after.connection, p.attempt_id, 1);
  must(
    last.counters[`read:${p.attempt_id}`] > first.counters[`read:${p.attempt_id}`],
    "completion was observed with an authenticated GET",
  );
}
export function reconcilePayment(flow = "worker", pool = "reconcile_ready") {
  const p = poolMember(pool, flow);
  authenticated("customer", p.customer);
  const initial = request(flow, "GET", `/api/v1/orders/${p.id}`, null, { name: "/api/v1/orders/{id}" });
  must(initial.contract.payment_state !== "settled", "reconciliation starts before settlement");
  const fresh = prepareCheckout(flow, p);
  const notice = nowpayments.pay(fresh.invoice_id, { status: "finished", deliver: "return" });
  must(notice.status === 200, "provider evidence created without callback");
  authenticated("owner");
  recent();
  const start = Date.now();
  const queued = request(
    flow,
    "POST",
    "/api/v1/admin/finance/reconcile",
    { payment_id: String(notice.json.payment_id), reason: "Synthetic measured reconciliation" },
    { portal: "admin" },
  );
  must(queued.queued, "new reconciliation queued");
  request(
    flow,
    "GET",
    `/api/v1/admin/finance/reconciliation?direction=incoming&payment_id=${notice.json.payment_id}`,
    null,
    { portal: "admin", name: "/api/v1/admin/finance/reconciliation" },
  );
  authenticated("customer", p.customer);
  poll(
    flow,
    `/api/v1/orders/${p.id}`,
    (r) => r.contract?.payment_state === "settled",
    { name: "/api/v1/orders/{id}" },
    120,
  );
  paidVisible.add(Date.now() - start, { flow: flow });
}
export function paymentSignals() {
  const p = poolMember("payment_edges", "payment_signals");
  authenticated("customer", p.customer);
  const fresh = prepareCheckout("payment_signals", p);
  const invalid = nowpayments.pay(fresh.invoice_id, { status: "waiting", deliver: "return", bad_signature: true });
  must(invalid.status === 200, "invalid signed fixture prepared");
  const rejected = api.postRaw("/api/v1/webhooks/payments/nowpayments", invalid.json.body, {
    flow: "payment_signals",
    step: "bad_signature",
    name: "/api/v1/webhooks/payments/nowpayments",
    headers: { "x-nowpayments-sig": invalid.json.signature },
    expect: [400, 401, 403],
  });
  must(rejected.ok, "bad signature rejected");
  const before = request("payment_signals", "GET", `/api/v1/orders/${p.id}`, null, { name: "/api/v1/orders/{id}" });
  must(before.contract.payment_state !== "settled", "invalid callback did not settle");
  const partial = nowpayments.pay(fresh.invoice_id, {
    status: "partially_paid",
    amount: p.partial_amount,
    deliver: "push",
    payment_id: invalid.json.payment_id,
  });
  must(partial.status === 200, "partial evidence delivered");
  // Queue ordering is deliberately bounded. The read confirms partial evidence
  // has reached history before checking that no fulfillment was granted.
  poll(
    "payment_signals",
    `/api/v1/orders/${p.id}/payments`,
    (r) => r.receipts.length > 0,
    { name: "/api/v1/orders/{id}/payments" },
    60,
  );
  const mid = request("payment_signals", "GET", `/api/v1/orders/${p.id}`, null, { name: "/api/v1/orders/{id}" });
  must(mid.contract.payment_state !== "settled", "partial funds never settle");
  must(
    nowpayments.pay(fresh.invoice_id, {
      status: "finished",
      deliver: "push",
      duplicates: 3,
      payment_id: invalid.json.payment_id,
    }).status === 200,
    "final replayed signal delivered",
  );
  poll(
    "payment_signals",
    `/api/v1/orders/${p.id}`,
    (r) => r.contract?.payment_state === "settled",
    { name: "/api/v1/orders/{id}" },
    60,
  );
  const history = request("payment_signals", "GET", `/api/v1/orders/${p.id}/payments`, null, {
    name: "/api/v1/orders/{id}/payments",
  });
  must(history.attempts.length === 1, "replayed callback kept one attempt");
}
export function priceSync() {
  const p = poolMember("price_sync_measured", "price_sync");
  authenticated("owner");
  recent();
  must(
    nexus.shiftPrices({ product_id: p.supplier_product_id, price: p.changed_price }).status === 200,
    "synthetic supplier cost changed",
  );
  const start = Date.now();
  const queued = request("price_sync", "POST", "/api/v1/admin/shop/price-sync", {}, { portal: "admin", expect: [202] });
  must(queued.queued, "price sync enqueued");
  poll(
    "price_sync",
    `/api/v1/admin/shop/products/${p.id}`,
    (r) => r.price_review?.supplier_total === p.changed_price && Date.parse(r.price_review.checked_at) >= start - 1000,
    { portal: "admin", name: "/api/v1/admin/shop/products/{id}" },
    180,
  );
  fanoutDrain.add((Date.now() - start) / 1000, { flow: "price_sync" });
}
export function readiness() {
  for (const path of ["/health/live", "/health/ready"]) {
    const r = api.get(path, { flow: "readiness", step: "probe", name: path, lane: "api", expect: [200] });
    must(r.ok, "service probe healthy");
  }
}

export function finance() {
  authenticated("owner");
  request("finance", "GET", "/api/v1/admin/finance", null, { portal: "admin" });
  reconcilePayment("finance", "finance_ready");
}
