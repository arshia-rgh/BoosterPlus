/** Isolated protocol fixtures. Never run outside the load-test network.
 * Provider host names remain unchanged in the application. Private DNS and a
 * private CA direct those names here; the network must deny all internet egress.
 * No application database is changed by this process.
 */
import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { createHash, createHmac, generateKeyPairSync, randomBytes, sign, timingSafeEqual } from "node:crypto";
import { accountPin, fazerProvider } from "./fazercards.mjs";
import { openJournal } from "./journal.mjs";
import { within, pinnedRequest } from "../bin/safety.mjs";
import {
  privateDirectory,
  readPrivateJSON,
  readPrivate,
  writePrivateJSON,
  writePrivateText,
} from "../seed/private-files.mjs";

const env = process.env;
const service = env.LT_STUB_SERVICE;
if (!["nowpayments", "nexus", "fazercards", "google"].includes(service))
  throw new Error("LT_STUB_SERVICE must be nowpayments, nexus, fazercards or google");
const marker = env.LT_ENV_MARKER;
if (!/^loadtest-[a-f0-9]{16,64}-v1$/.test(marker ?? "") || env.LT_MODE !== "isolated")
  throw new Error("isolated environment marker required");
const token = env.LT_STUB_CONTROL_TOKEN;
if (!token || token.length < 32) throw new Error("run-scoped control token required");
const bind = env.LT_STUB_BIND ?? "127.0.0.1";
if (
  !net.isIP(bind) ||
  !(
    bind === "127.0.0.1" ||
    bind === "::1" ||
    /^10\./.test(bind) ||
    /^192\.168\./.test(bind) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(bind)
  )
)
  throw new Error("bind must be an explicit private IP");
const pins = JSON.parse(env.LT_PINNED_HOSTS ?? "{}");
const cidrs = JSON.parse(env.LT_ISOLATED_CIDRS ?? "[]");
if (!Array.isArray(cidrs) || !cidrs.length) throw new Error("Explicit isolated CIDRs required");
for (const ip of Object.values(pins))
  if (
    !net.isIP(ip) ||
    !within(ip, cidrs) ||
    !(
      ip === "127.0.0.1" ||
      ip === "::1" ||
      /^10\./.test(ip) ||
      /^192\.168\./.test(ip) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    )
  )
    throw new Error("Callback pins must stay inside approved private ranges");
const ca = fs.readFileSync(env.LT_CA_FILE);
if (createHash("sha256").update(ca).digest("hex") !== env.LT_CA_SHA256) throw new Error("CA fingerprint mismatch");
const origins = ["CUSTOMER", "ADMIN", "BOOSTER"].map((p) => new URL(env[`LT_ORIGIN_${p}`]));
for (const u of origins) {
  if (
    u.protocol !== "https:" ||
    !u.hostname.endsWith(".test") ||
    u.username ||
    u.password ||
    u.pathname !== "/" ||
    u.search ||
    u.hash ||
    !pins[u.hostname]
  )
    throw new Error("exact isolated portal origins and pinned DNS required");
}
const callback = `${origins[0].origin}/api/v1/webhooks/payments/nowpayments`;
const root = env.LT_STUB_STATE_DIR;
if (!path.isAbsolute(root ?? "") || !fs.existsSync(path.join(root, "owner.json")))
  throw new Error("initialize the marked private state directory first");
privateDirectory(root);
const owner = readPrivateJSON(path.join(root, "owner.json"));
if (owner.marker !== marker || owner.kind !== "playora-loadtest") throw new Error("state directory ownership mismatch");
const fresh = {
  version: 1,
  marker,
  service,
  seq: 10000,
  config: {},
  invoices: {},
  payments: {},
  payouts: {},
  orders: {},
  codes: {},
  grants: {},
  counters: {},
  products: defaultProducts(),
};
const persistence = openJournal(root, service, marker, fresh);
const state = persistence.state;
const aggregateCounters = new Set([
  "payment_updates",
  "wire_only_notifications",
  "unknown_requests",
  "POST /v1/auth",
  "POST /v1/invoice",
  "GET /v1/payment/",
  "GET /v1/payment/{id}",
  "GET /v1/full-currencies",
  "GET /v1/merchant/coins",
  "POST /v1/payout/validate-address",
  "POST /v1/payout",
  "GET /v1/payout",
  "GET /v1/payout/{id}",
  "POST /v1/payout/{id}/verify",
  "GET /api/v1/sandbox",
  "GET /api/v1/sandbox/balance",
  "GET /api/v2/shops/my/balance",
  "GET /api/v1/catalog",
  "GET /api/v1/products/{id}",
  "POST /api/v1/orders",
  "GET /api/v1/orders",
  "GET /api/v1/orders/{id}",
]);
function save() {
  persistence.save();
}
function count(key) {
  persistence.increment(key);
}
function countRoute(req, url) {
  const route =
    url.pathname === "/v1/payout/validate-address"
      ? url.pathname
      : url.pathname.replace(/(products|orders|payment|payout)\/[^/]+/, "$1/{id}");
  const key = `${req.method} ${route}`;
  count(aggregateCounters.has(key) ? key : "unknown_requests");
}
function id() {
  return persistence.nextID();
}
function same(a, b) {
  const x = Buffer.from(String(a ?? ""));
  const y = Buffer.from(String(b ?? ""));
  return x.length === y.length && timingSafeEqual(x, y);
}
function json(res, status, value) {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
    "x-loadtest-marker": marker,
  });
  res.end(JSON.stringify(value));
}
function bad(res, status = 422) {
  json(res, status, { error: "isolated fixture request rejected" });
}
async function body(req) {
  let n = 0;
  const parts = [];
  for await (const part of req) {
    n += part.length;
    if (n > 262144) throw new Error("body cap");
    parts.push(part);
  }
  const raw = Buffer.concat(parts).toString("utf8");
  return req.headers["content-type"]?.startsWith("application/x-www-form-urlencoded")
    ? Object.fromEntries(new URLSearchParams(raw))
    : raw
      ? JSON.parse(raw)
      : {};
}
function sorted(value) {
  return Array.isArray(value)
    ? value.map(sorted)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, sorted(value[k])]),
        )
      : value;
}
function signedPayment(payment, corrupt = false) {
  const raw = JSON.stringify(sorted(payment));
  return {
    body: raw,
    signature: corrupt
      ? "0".repeat(128)
      : createHmac("sha512", env.LT_NOWPAYMENTS_IPN_SECRET).update(raw).digest("hex"),
  };
}
async function pushPayment(notice) {
  // This is the only outbound request in the process; caller-supplied URLs are
  // never destinations. Shared transport pins every socket and caps its lifetime.
  const config = {
    mode: "isolated",
    origins: Object.fromEntries(origins.map((u, i) => [["customer", "admin", "booster"][i], u.origin])),
    pins,
    ca_file: env.LT_CA_FILE,
  };
  const out = await pinnedRequest(config, callback, {
    method: "POST",
    timeout: 15000,
    headers: { "content-type": "application/json", "x-nowpayments-sig": notice.signature },
    body: notice.body,
  });
  return out.status;
}
function defaultProducts() {
  return ["id", "code"].map((kind, n) => ({
    id: `lt-game:items:${kind}`,
    name: `Synthetic ${kind} item`,
    price: String(2 + n),
    type: kind === "code" ? "cdkey" : "topup",
    deliveryData:
      kind === "id" ? [{ id: "player_id", label: "Synthetic player ID", type: "text", required: true }] : [],
    amountType: { type: "one" },
    metadata: { region: { global: true } },
  }));
}
function requiredSecrets() {
  const names =
    service === "nowpayments"
      ? ["LT_NOWPAYMENTS_API_KEY", "LT_NOWPAYMENTS_IPN_SECRET", "LT_NOWPAYMENTS_PASSWORD"]
      : service === "nexus"
        ? ["LT_NEXUS_TOKEN"]
        : service === "fazercards"
          ? ["LT_FAZERCARDS_API_KEY", "LT_FAZERCARDS_WEBHOOK_SECRET"]
          : ["LT_GOOGLE_CLIENT_ID", "LT_GOOGLE_CLIENT_SECRET"];
  for (const key of names) if ((env[key] ?? "").length < 16) throw new Error(`${key} synthetic secret missing`);
  if (service === "nowpayments" && !env.LT_NOWPAYMENTS_EMAIL?.endsWith(".invalid"))
    throw new Error("synthetic dashboard email required");
  if (
    service === "fazercards" &&
    (!env.LT_FAZERCARDS_API_KEY.startsWith("fc_") ||
      env.LT_FAZERCARDS_WEBHOOK_SECRET.length < 32 ||
      env.LT_FAZERCARDS_API_KEY === env.LT_FAZERCARDS_WEBHOOK_SECRET ||
      env.LT_FAZERCARDS_ACCOUNT_PIN !== accountPin)
  )
    throw new Error("Synthetic FazerCards account binding or secret invalid");
  if (service === "nexus" && !/^\d{1,20}:[!-~]{8,1000}$/.test(env.LT_NEXUS_TOKEN))
    throw new Error("synthetic shop token invalid");
}
requiredSecrets();
const fazer = fazerProvider({ state, persistence, env, json, bad, same, body, id, count, save });

async function control(req, res, url) {
  if (!same(req.headers.authorization, `Bearer ${token}`) || !same(req.headers["x-loadtest-marker"], marker))
    return bad(res, 403);
  if (url.pathname === "/__control/health" && req.method === "GET")
    return json(res, 200, { service, marker, isolated: true, persistent: true });
  if (url.pathname === "/__control/stats" && req.method === "GET") {
    const attempt = url.searchParams.get("attempt_id");
    const reference = url.searchParams.get("reference");
    if ([attempt, reference].some((value) => value !== null && !/^[a-f0-9-]{36}$/.test(value))) return bad(res);
    // Never enumerate dynamic per-attempt counters on a long-running soak.
    const keys = [...aggregateCounters];
    if (attempt) keys.push(`invoice:${attempt}`, `payout:${attempt}`);
    if (reference) keys.push(`order:${reference}`, `create:${reference}`, `read:${reference}`);
    return json(res, 200, {
      marker,
      counters: Object.fromEntries(keys.map((key) => [key, state.counters[key] ?? 0])),
      process: {
        rss_bytes: process.memoryUsage().rss,
        cpu_microseconds: process.cpuUsage(),
        uptime_seconds: process.uptime(),
      },
      ...persistence.stats(attempt, reference, url.searchParams.get("invoice_id")),
    });
  }
  if (url.pathname === "/__control/config" && req.method === "POST") {
    const b = await body(req);
    const allowed = ["delay_ms", "invoice_failure", "order_status", "order_failure", "catalog_unavailable"];
    if (
      Object.keys(b).some((k) => !allowed.includes(k)) ||
      (b.delay_ms !== undefined && (!Number.isInteger(b.delay_ms) || b.delay_ms < 0 || b.delay_ms > 30000))
    )
      return bad(res);
    if (b.order_status && !["pending", "completed", "failed", "partially_completed"].includes(b.order_status))
      return bad(res);
    if (b.order_failure && !["", "funding", "timeout_after_create", "unavailable"].includes(b.order_failure))
      return bad(res);
    if (b.invoice_failure && !["", "timeout_after_create", "unavailable"].includes(b.invoice_failure)) return bad(res);
    persistence.patchConfig(b);
    save();
    return json(res, 200, { marker, configured: Object.keys(b) });
  }
  if (service === "nowpayments") {
    if (req.method === "GET" && url.pathname === "/__control/invoices") {
      const found = persistence.invoices(url.searchParams.get("attempt_id"));
      return json(res, 200, {
        marker,
        invoices: found.items,
        total: found.total,
        truncated: found.total > found.items.length,
      });
    }
    const pay = /^\/__control\/invoices\/(\d+)\/pay$/.exec(url.pathname);
    if (pay && req.method === "POST") {
      const invoice = state.invoices[pay[1]];
      if (!invoice) return bad(res, 404);
      const b = await body(req);
      const status = b.status ?? "finished";
      if (
        ![
          "waiting",
          "confirming",
          "confirmed",
          "sending",
          "partially_paid",
          "finished",
          "failed",
          "refunded",
          "expired",
        ].includes(status) ||
        !["return", "push"].includes(b.deliver ?? "return") ||
        !Number.isInteger(b.duplicates ?? 1) ||
        (b.duplicates ?? 1) < 1 ||
        (b.duplicates ?? 1) > 8 ||
        !Number.isInteger(b.delay_ms ?? 0) ||
        (b.delay_ms ?? 0) < 0 ||
        (b.delay_ms ?? 0) > 30000
      )
        return bad(res);
      const paymentID = b.payment_id ?? id();
      if (!/^\d{1,19}$/.test(String(paymentID))) return bad(res);
      if (state.payments[paymentID] && state.payments[paymentID].invoice_id !== invoice.id) return bad(res, 409);
      const amount = String(b.amount ?? invoice.price_amount);
      if (!/^(0|[1-9]\d{0,10})(\.\d{1,8})?$/.test(amount)) return bad(res);
      const payment = {
        payment_id: paymentID,
        invoice_id: invoice.id,
        order_id: invoice.order_id,
        payment_status: status,
        price_amount: String(invoice.price_amount),
        price_currency: invoice.price_currency,
        pay_amount: String(invoice.price_amount),
        actually_paid: amount,
        pay_currency: "usdttrc20",
        network: "trx",
        outcome_amount: amount,
        outcome_currency: "usdttrc20",
        pay_address: "synthetic-not-payable-address",
        payin_hash: `fixture-${paymentID}`,
        created_at: state.payments[paymentID]?.created_at ?? new Date().toISOString(),
      };
      // Invalid signatures are wire-only negative evidence. Discovery/GET must
      // never gain funds from a callback that is meant to be rejected.
      if (b.bad_signature !== true && b.wire_only !== true) {
        persistence.put("payments", String(paymentID), payment);
        count("payment_updates");
      } else count("wire_only_notifications");
      save();
      const notice = signedPayment(payment, b.bad_signature === true);
      if (b.delay_ms) await new Promise((resolve) => setTimeout(resolve, b.delay_ms));
      const statuses = [];
      if (b.deliver === "push") for (let n = 0; n < (b.duplicates ?? 1); n++) statuses.push(await pushPayment(notice));
      return json(res, 200, { marker, payment_id: paymentID, ...notice, callback_statuses: statuses });
    }
  }
  if (service === "fazercards") return fazer.control(req, res, url);
  if (service === "nexus") {
    if (url.pathname === "/__control/products" && req.method === "POST") {
      const b = await body(req);
      if (
        !/^lt-game:items:[a-f0-9-]{36}$/.test(b.id ?? "") ||
        persistence.productByID(b.id) ||
        !["id", "code"].includes(b.kind) ||
        !/^\d{1,8}(\.\d{1,6})?$/.test(String(b.price))
      )
        return bad(res);
      const product = {
        ...defaultProducts()[b.kind === "id" ? 0 : 1],
        id: b.id,
        name: `Synthetic ${b.kind} fixture`,
        price: String(b.price),
      };
      persistence.product(product);
      save();
      return json(res, 200, { marker, product });
    }
    if (url.pathname === "/__control/prices/shift" && req.method === "POST") {
      const b = await body(req);
      const product = persistence.productByID(b.product_id);
      if (!product || !/^\d{1,8}(\.\d{1,6})?$/.test(String(b.price))) return bad(res);
      product.price = String(b.price);
      persistence.product(product);
      save();
      return json(res, 200, { marker, product });
    }
    const signal = /^\/__control\/orders\/(\d+)\/signal$/.exec(url.pathname);
    if (signal && req.method === "POST") {
      const row = state.orders[signal[1]],
        b = await body(req);
      if (
        !row ||
        Object.keys(b).some((key) => key !== "bad_signature") ||
        (b.bad_signature !== undefined && typeof b.bad_signature !== "boolean")
      )
        return bad(res);
      const raw_body = JSON.stringify({ type: "statusChange", order: row });
      const signature = b.bad_signature
        ? "0".repeat(64)
        : createHmac("sha256", env.LT_NEXUS_TOKEN).update(raw_body).digest("hex");
      // Returning a signed hint changes neither provider nor application state.
      return json(res, 200, { marker, raw_body, signature });
    }
    const update = /^\/__control\/orders\/(\d+)$/.exec(url.pathname);
    if (update && req.method === "POST") {
      const row = state.orders[update[1]],
        b = await body(req);
      if (!row || !["pending", "completed", "failed", "partially_completed"].includes(b.status)) return bad(res);
      row.status = b.status;
      if (b.status === "partially_completed") {
        row.requestedQuantity = row.amount;
        row.deliveredQuantity = String(Number(row.amount) / 2);
      }
      row.updatedAt = new Date().toISOString();
      persistence.put("orders", update[1], row);
      save();
      return json(res, 200, { marker, order: row });
    }
  }
  if (service === "google" && url.pathname === "/__control/grants" && req.method === "POST") {
    const b = await body(req);
    if (
      typeof b.email !== "string" ||
      b.email.length > 254 ||
      !/^[a-z0-9._+-]+@[a-z0-9.-]+\.invalid$/.test(b.email ?? "") ||
      !/^loadtest-/.test(b.email)
    )
      return bad(res);
    const grant = randomBytes(32).toString("hex");
    persistence.put("grants", grant, { email: b.email, expires: Date.now() + 60000 });
    save();
    return json(res, 200, { marker, grant });
  }
  if (service === "google" && url.pathname === "/__control/authorize" && req.method === "POST") {
    const b = await body(req);
    const authorize = new URL(b.url);
    if (
      authorize.origin !== "https://accounts.google.com" ||
      authorize.pathname !== "/o/oauth2/v2/auth" ||
      authorize.username ||
      authorize.password ||
      authorize.hash
    )
      return bad(res);
    authorize.searchParams.set("lt_grant", b.grant);
    return json(res, 200, { marker, callback: authorizeGrant(authorize.searchParams) });
  }
  return bad(res, 404);
}

async function nowpayments(req, res, url) {
  if (!same(req.headers["x-api-key"], env.LT_NOWPAYMENTS_API_KEY)) return bad(res, 401);
  countRoute(req, url);
  if (state.config.delay_ms) await new Promise((r) => setTimeout(r, state.config.delay_ms));
  if (url.pathname === "/v1/auth" && req.method === "POST") {
    const b = await body(req);
    if (!same(b.email, env.LT_NOWPAYMENTS_EMAIL) || !same(b.password, env.LT_NOWPAYMENTS_PASSWORD))
      return bad(res, 401);
    return json(res, 200, { token: `synthetic-bearer-${marker}` });
  }
  if (url.pathname === "/v1/invoice" && req.method === "POST") {
    const b = await body(req);
    if (
      b.ipn_callback_url !== callback ||
      b.price_currency !== "usd" ||
      b.pay_currency ||
      typeof b.is_fixed_rate !== "boolean" ||
      typeof b.is_fee_paid_by_user !== "boolean" ||
      !/^[a-f0-9-]{36}$/.test(b.order_id ?? "") ||
      !(Number(b.price_amount) > 0)
    )
      return bad(res);
    if (state.config.invoice_failure === "unavailable") {
      save();
      return bad(res, 503);
    }
    const invoiceID = id();
    const row = {
      id: invoiceID,
      order_id: b.order_id,
      price_amount: b.price_amount,
      price_currency: b.price_currency,
      invoice_url: `https://nowpayments.io/payment/?iid=${invoiceID}`,
      is_fixed_rate: b.is_fixed_rate,
      is_fee_paid_by_user: b.is_fee_paid_by_user,
    };
    persistence.put("invoices", invoiceID, row);
    count(`invoice:${b.order_id}`);
    save();
    if (state.config.invoice_failure === "timeout_after_create") {
      req.socket.destroy();
      return;
    }
    return json(res, 200, row);
  }
  if (url.pathname === "/v1/payment/" && req.method === "GET") {
    if (!same(req.headers.authorization, `Bearer synthetic-bearer-${marker}`)) return bad(res, 401);
    const p = Number(url.searchParams.get("page") ?? 0);
    if (!Number.isSafeInteger(p) || p < 0 || p > 20000) return bad(res);
    return json(res, 200, persistence.paymentPage(p));
  }
  const payment = /^\/v1\/payment\/(\d+)$/.exec(url.pathname);
  if (payment && req.method === "GET")
    return state.payments[payment[1]] ? json(res, 200, state.payments[payment[1]]) : bad(res, 404);
  if (url.pathname === "/v1/full-currencies" && req.method === "GET")
    return json(res, 200, {
      currencies: [{ code: "usdttrc20", name: "Synthetic USDT", network: "trx", is_stable: true, enabled: true }],
    });
  if (url.pathname === "/v1/merchant/coins" && req.method === "GET")
    return json(res, 200, { selectedCurrencies: ["usdttrc20"] });
  if (url.pathname.startsWith("/v1/payout")) {
    if (env.LT_ALLOW_STUB_PAYOUTS !== "1") return bad(res, 403);
    if (url.pathname === "/v1/payout/validate-address" && req.method === "POST") {
      const b = await body(req);
      if (!String(b.address).startsWith("synthetic-")) return bad(res);
      return json(res, 200, { status: true });
    }
    if (!same(req.headers.authorization, `Bearer synthetic-bearer-${marker}`)) return bad(res, 401);
    if (url.pathname === "/v1/payout" && req.method === "POST") {
      const b = await body(req),
        w = b.withdrawals?.[0];
      if (
        b.withdrawals?.length !== 1 ||
        !String(w.address).startsWith("synthetic-") ||
        !/^\d+(\.\d+)?$/.test(String(w.amount)) ||
        !/^[-a-f0-9]{36}$/.test(w.unique_external_id ?? "")
      )
        return bad(res);
      const payoutID = id(),
        batch = id(),
        row = { ...w, id: payoutID, batch_withdrawal_id: batch, status: "waiting", hash: "" };
      persistence.put("payouts", payoutID, row);
      count(`payout:${w.unique_external_id}`);
      save();
      return json(res, 200, { id: batch, withdrawals: [row] });
    }
    const verify = /^\/v1\/payout\/(\d+)\/verify$/.exec(url.pathname);
    if (verify && req.method === "POST") {
      const b = await body(req);
      if (b.verification_code !== "123456") return bad(res);
      const rows = persistence.payoutsForBatch(verify[1]);
      if (rows.length !== 1) return bad(res, 404);
      rows[0].status = "finished";
      rows[0].hash = `synthetic-${rows[0].id}`;
      persistence.put("payouts", rows[0].id, rows[0]);
      save();
      return json(res, 200, { status: true });
    }
    const get = /^\/v1\/payout\/(\d+)$/.exec(url.pathname);
    if (get && req.method === "GET")
      return state.payouts[get[1]] ? json(res, 200, state.payouts[get[1]]) : bad(res, 404);
    if (url.pathname === "/v1/payout" && req.method === "GET") {
      const p = Number(url.searchParams.get("page") ?? 0);
      if (!Number.isSafeInteger(p) || p < 0 || p > 20000) return bad(res);
      return json(res, 200, persistence.payoutPage(p));
    }
  }
  return bad(res, 404);
}
async function nexus(req, res, url) {
  if (!same(req.headers.authorization, `Shop ${env.LT_NEXUS_TOKEN}`)) return bad(res, 401);
  countRoute(req, url);
  if (state.config.delay_ms) await new Promise((r) => setTimeout(r, state.config.delay_ms));
  if (req.method === "GET" && url.pathname === "/api/v1/sandbox")
    return json(res, 200, { mode: "sandbox", realMoney: false });
  if (req.method === "GET" && ["/api/v1/sandbox/balance", "/api/v2/shops/my/balance"].includes(url.pathname))
    return json(res, 200, { balance: "1000000.00" });
  if (req.method === "GET" && url.pathname === "/api/v1/catalog")
    return state.config.catalog_unavailable
      ? bad(res, 503)
      : json(res, 200, {
          games: [{ id: "lt-game", name: "Synthetic game" }],
          categories: [{ id: "lt-game:items", name: "Synthetic items" }],
          products: state.products,
        });
  if (req.method === "GET" && url.pathname.startsWith("/api/v1/products/")) {
    const row = persistence.productByID(decodeURIComponent(url.pathname.slice("/api/v1/products/".length)));
    if (!row) return bad(res, 404);
    const amount = url.searchParams.get("amount") ?? "1";
    if (!/^\d+(\.\d+)?$/.test(amount)) return bad(res);
    const total = String(Number(amount) * Number(row.price));
    return json(res, 200, {
      ...row,
      availableAmount: "1000000",
      quote: {
        amount,
        fillableAmount: amount,
        totalPrice: total,
        parts: [{ amount, unitPrice: row.price, totalPrice: total }],
      },
    });
  }
  if (url.pathname === "/api/v1/orders" && req.method === "POST") {
    const b = await body(req),
      product = persistence.productByID(b.product);
    if (
      !product ||
      b.allowSplit !== false ||
      !/^[a-f0-9-]{36}$/.test(b.externalId ?? "") ||
      Number(b.amount) <= 0 ||
      Number(b.maxTotalPrice) < Number(product.price) * Number(b.amount)
    )
      return bad(res);
    count(`create:${b.externalId}`);
    save();
    if (state.config.order_failure === "funding") {
      save();
      return json(res, 400, { errorCode: "NOT_ENOUGH_SHOP_BALANCE", errorMessage: "Synthetic funding failure" });
    }
    if (state.config.order_failure === "unavailable") {
      save();
      return bad(res, 503);
    }
    const orderID = id();
    const status = state.config.order_status ?? "completed";
    const row = {
      id: Number(orderID),
      externalId: b.externalId,
      product: b.product,
      amount: String(b.amount),
      totalPrice: String(Number(product.price) * Number(b.amount)),
      status,
      updatedAt: new Date().toISOString(),
      cdKeys:
        product.type === "cdkey" && status === "completed" ? [{ code: `SYNTHETIC-NOT-REDEEMABLE-${orderID}` }] : [],
    };
    if (status === "partially_completed") {
      row.requestedQuantity = row.amount;
      row.deliveredQuantity = String(Number(row.amount) / 2);
    }
    persistence.put("orders", orderID, row);
    count(`order:${b.externalId}`);
    save();
    if (state.config.order_failure === "timeout_after_create") {
      req.socket.destroy();
      return;
    }
    return json(res, 200, row);
  }
  if (url.pathname === "/api/v1/orders" && req.method === "GET") {
    const offset = Number(url.searchParams.get("offset") ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return bad(res);
    return json(res, 200, persistence.orderPage(offset));
  }
  const found = /^\/api\/v1\/orders\/(\d+)$/.exec(url.pathname);
  if (found && req.method === "GET")
    return state.orders[found[1]] ? json(res, 200, state.orders[found[1]]) : bad(res, 404);
  return bad(res, 404);
}

let key;
if (service === "google") {
  const keyFile = path.join(root, "google-signing.pem");
  if (!fs.existsSync(keyFile)) {
    const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
    writePrivateText(keyFile, pair.privateKey.export({ type: "pkcs8", format: "pem" }));
  }
  key = readPrivate(keyFile);
}
function authorizeGrant(p) {
  const grant = state.grants[p.get("lt_grant")];
  if (
    !grant ||
    grant.expires < Date.now() ||
    p.get("client_id") !== env.LT_GOOGLE_CLIENT_ID ||
    p.get("response_type") !== "code" ||
    p.get("code_challenge_method") !== "S256" ||
    !p.get("nonce") ||
    !p.get("state") ||
    !p.get("code_challenge")
  )
    throw new Error("invalid OIDC grant");
  const redirect = p.get("redirect_uri");
  if (
    !origins.some(
      (o, i) => redirect === `${o.origin}/api/v1/auth/portals/${["customer", "admin", "booster"][i]}/google/callback`,
    )
  )
    throw new Error("invalid OIDC redirect");
  const code = randomBytes(32).toString("hex");
  persistence.put("codes", code, {
    ...grant,
    nonce: p.get("nonce"),
    challenge: p.get("code_challenge"),
    redirect,
    expires: Date.now() + 60000,
  });
  persistence.remove("grants", p.get("lt_grant"));
  save();
  const dest = new URL(redirect);
  dest.searchParams.set("code", code);
  dest.searchParams.set("state", p.get("state"));
  return dest.href;
}
async function google(req, res, url) {
  const issuer = "https://accounts.google.com";
  if (req.method === "GET" && url.pathname === "/.well-known/openid-configuration")
    return json(res, 200, {
      issuer,
      authorization_endpoint: `${issuer}/o/oauth2/v2/auth`,
      token_endpoint: `${issuer}/token`,
      jwks_uri: `${issuer}/jwks`,
      response_types_supported: ["code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["RS256"],
    });
  if (req.method === "GET" && url.pathname === "/jwks") {
    const { createPublicKey } = await import("node:crypto");
    return json(res, 200, {
      keys: [{ ...createPublicKey(key).export({ format: "jwk" }), kid: "loadtest", alg: "RS256", use: "sig" }],
    });
  }
  if (req.method === "GET" && url.pathname === "/o/oauth2/v2/auth") {
    res.writeHead(302, { location: authorizeGrant(url.searchParams), "cache-control": "no-store" });
    return res.end();
  }
  if (req.method === "POST" && url.pathname === "/token") {
    const b = await body(req),
      code = state.codes[b.code];
    if (typeof b.code !== "string") return bad(res);
    persistence.remove("codes", b.code);
    save();
    let client = b.client_id,
      secret = b.client_secret;
    if (req.headers.authorization?.startsWith("Basic "))
      [client, secret] = Buffer.from(req.headers.authorization.slice(6), "base64")
        .toString()
        .split(":")
        .map(decodeURIComponent);
    if (
      !code ||
      code.expires < Date.now() ||
      !same(client, env.LT_GOOGLE_CLIENT_ID) ||
      !same(secret, env.LT_GOOGLE_CLIENT_SECRET) ||
      b.grant_type !== "authorization_code" ||
      b.redirect_uri !== code.redirect ||
      createHash("sha256")
        .update(b.code_verifier ?? "")
        .digest("base64url") !== code.challenge
    )
      return bad(res, 400);
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "loadtest", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: issuer,
        aud: client,
        azp: client,
        sub: createHash("sha256").update(code.email).digest("hex"),
        email: code.email,
        email_verified: true,
        nonce: code.nonce,
        iat: now,
        auth_time: now,
        exp: now + 300,
      }),
    ).toString("base64url");
    const raw = `${header}.${payload}`;
    const jwt = `${raw}.${sign("RSA-SHA256", Buffer.from(raw), key).toString("base64url")}`;
    return json(res, 200, {
      access_token: randomBytes(24).toString("hex"),
      token_type: "Bearer",
      expires_in: 300,
      id_token: jwt,
    });
  }
  return bad(res, 404);
}
async function handle(req, res, surface) {
  try {
    persistence.assertHealthy();
    const url = new URL(req.url, "https://fixture.invalid");
    if (surface === "control") return await control(req, res, url);
    const host = String(req.headers.host ?? "").split(":")[0];
    const allowed =
      service === "nowpayments"
        ? ["api.nowpayments.io", "nowpayments.io"]
        : service === "fazercards"
          ? ["api.fzr.cards"]
          : service === "nexus"
            ? ["nexus.amadeustech.dev", "nexus-sandbox.amadeustech.dev"]
            : ["accounts.google.com"];
    if (!allowed.includes(host) || url.pathname.startsWith("/__control")) return bad(res, 403);
    return await { nowpayments, nexus, fazercards: fazer.provider, google }[service](req, res, url);
  } catch {
    if (!res.headersSent) bad(res, persistence.healthy() ? 422 : 503);
    else res.destroy();
  }
}
const provider = https.createServer(
  { key: fs.readFileSync(env.LT_STUB_TLS_KEY), cert: fs.readFileSync(env.LT_STUB_TLS_CERT), minVersion: "TLSv1.2" },
  (q, s) => handle(q, s, "provider"),
);
const controls = http.createServer((q, s) => handle(q, s, "control"));
for (const server of [provider, controls]) {
  server.requestTimeout = 35000;
  server.headersTimeout = 10000;
  server.maxHeadersCount = 40;
}
provider.listen(Number(env.LT_STUB_TLS_PORT ?? 443), bind);
controls.listen(
  Number(env.LT_STUB_CONTROL_PORT ?? { nowpayments: 9080, nexus: 9081, google: 9082, fazercards: 9083 }[service]),
  bind,
);
process.on("SIGTERM", () => {
  save();
  provider.close();
  controls.close();
});
