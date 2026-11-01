// Control clients for the isolated provider stubs (stubs/*/server.mjs). These
// talk ONLY to private control ports; the provider-facing side of each stub is
// reached by the SUT through DNS aliases inside the isolated network.
import http from "k6/http";
import { CFG } from "./config.js";
import { RUN, assertIsolated } from "./guard.js";
import { isIsolatedHost, normaliseHost, parseOrigin } from "./core/hostguard.js";

function controlOrigin(origin, name) {
  if (RUN.mode !== "isolated") throw new Error(`${name} stub control is isolated-only`);
  if (origin === "") throw new Error(`${name} stub control origin is not configured`);
  const host = normaliseHost(parseOrigin(origin).host);
  if (!isIsolatedHost(host) && !host.endsWith(".internal"))
    throw new Error(`${name} stub control must be a private name`);
  return origin;
}

export function control(origin, method, path, body, step) {
  assertIsolated("Stub control");
  const pins = JSON.parse(__ENV.LT_PINNED_HOSTS || "{}");
  if (!pins[parseOrigin(origin).host]) throw new Error("Unpinned stub control");
  if (!/^[a-zA-Z0-9_-]{32,}$/u.test(__ENV.LT_STUB_CONTROL_TOKEN || "")) throw new Error("Missing control token");
  const res = http.request(method, `${origin}${path}`, body === null ? null : JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${__ENV.LT_STUB_CONTROL_TOKEN}`,
      "X-Loadtest-Marker": __ENV.LT_ENV_MARKER,
    },
    responseType: "text",
    timeout: "30s",
    tags: { flow: "stub", kind: "stub", step, name: `stub:${step}` },
  });
  let json = null;
  if (res.status >= 200 && res.status < 300 && res.body) {
    try {
      json = JSON.parse(String(res.body));
    } catch (_error) {
      json = null;
    }
  }
  return { status: res.status, json };
}

export const nowpayments = {
  enabled() {
    return CFG.payments === "stub";
  },
  /**
   * Create/advance a payment for an invoice. With deliver:"return" the stub
   * answers {raw_body, signature, payment_id} for k6 to POST unmodified.
   * @param {string} invoiceId
   * @param {{status: string, amount?: string, deliver?: "return"|"push", duplicates?: number, delay_ms?: number, bad_signature?: boolean, payment_id?: string}} spec
   */
  pay(invoiceId, spec) {
    const origin = controlOrigin(CFG.stubs.nowpayments, "NOWPayments");
    return control(origin, "POST", `/__control/invoices/${encodeURIComponent(invoiceId)}/pay`, spec, "nowpayments.pay");
  },
  /** Find the stub invoice created for a PLAYORA payment attempt/order. @param {Record<string,string>} query */
  invoices(query) {
    const origin = controlOrigin(CFG.stubs.nowpayments, "NOWPayments");
    const qs = Object.entries(query)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join("&");
    return control(origin, "GET", `/__control/invoices?${qs}`, null, "nowpayments.invoices");
  },
  /** @param {Record<string,string>} [query] */
  stats(query = {}) {
    const origin = controlOrigin(CFG.stubs.nowpayments, "NOWPayments");
    const qs = Object.entries(query)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join("&");
    return control(origin, "GET", `/__control/stats${qs ? `?${qs}` : ""}`, null, "nowpayments.stats");
  },
  /** @param {Record<string, unknown>} config */
  config(config) {
    return control(
      controlOrigin(CFG.stubs.nowpayments, "NOWPayments"),
      "POST",
      "/__control/config",
      config,
      "nowpayments.config",
    );
  },
};

export const nexus = {
  signal(providerId, badSignature = false) {
    if (!/^\d+$/.test(String(providerId))) throw new Error("Synthetic provider order ID required");
    return control(
      controlOrigin(CFG.stubs.nexus, "Nexus"),
      "POST",
      `/__control/orders/${providerId}/signal`,
      { bad_signature: badSignature },
      "nexus.signal",
    );
  },
  enabled() {
    return CFG.supplier === "stub";
  },
  /** @param {Record<string,string>} [query] */
  stats(query = {}) {
    const origin = controlOrigin(CFG.stubs.nexus, "Nexus");
    const qs = Object.entries(query)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join("&");
    return control(origin, "GET", `/__control/stats${qs ? `?${qs}` : ""}`, null, "nexus.stats");
  },
  /** @param {Record<string, unknown>} config */
  config(config) {
    return control(controlOrigin(CFG.stubs.nexus, "Nexus"), "POST", "/__control/config", config, "nexus.config");
  },
  /** Shift prices for price-sync soak checks. @param {{product_id: string, price: string}} spec */
  shiftPrices(spec) {
    return control(
      controlOrigin(CFG.stubs.nexus, "Nexus"),
      "POST",
      "/__control/prices/shift",
      spec,
      "nexus.prices.shift",
    );
  },
};

export const fazercards = {
  stats(reference) {
    if (!/^[a-f0-9-]{36}$/.test(reference)) throw new Error("Synthetic attempt ID required");
    return control(
      controlOrigin(CFG.stubs.fazercards, "FazerCards"),
      "GET",
      `/__control/stats?reference=${reference}`,
      null,
      "fazercards.stats",
    );
  },
  signal(providerId, badSignature = false) {
    if (!/^ord-\d+$/.test(providerId)) throw new Error("Synthetic FazerCards order required");
    return control(
      controlOrigin(CFG.stubs.fazercards, "FazerCards"),
      "POST",
      `/__control/orders/${providerId}/signal`,
      { bad_signature: badSignature },
      "fazercards.signal",
    );
  },
  complete(providerId) {
    if (!/^ord-\d+$/.test(providerId)) throw new Error("Synthetic FazerCards order required");
    return control(
      controlOrigin(CFG.stubs.fazercards, "FazerCards"),
      "POST",
      `/__control/orders/${providerId}`,
      { status: "completed" },
      "fazercards.complete",
    );
  },
};
