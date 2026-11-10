import { prepareTopup, awaitTopup, settleCheckout } from "./wallet.js";
import {
  supplierPurchase,
  fazerPurchase,
  supplierReconciliation,
  paymentSignals,
  reconcilePayment,
  prepareCheckout,
  finance,
  readiness,
} from "./extended.js";
import { publicVideoPlayback } from "./video.js";
import { sleep } from "k6";
import { CFG } from "../lib/config.js";
import { api, page, assetsFrom, resetAssetCache } from "../lib/http.js";
import { catalog, games, pick, poolMember } from "../lib/data.js";
import { anonymous, refreshAnonymousCsrf } from "../lib/session.js";
import { freshSigninAddress } from "../lib/identities.js";
import { uuid } from "../lib/ids.js";
import { waitForCode } from "../lib/mailpit.js";
import { nowpayments, control } from "../lib/stubs.js";
import { uploadMedia } from "../lib/media.js";
import { think, typing } from "../lib/think.js";
import { streamOnce, parseEvents } from "../lib/sse.js";
import { checkoutReady, paidVisible, chatVisible, scanReady } from "../lib/metrics.js";
import { requireValue as must, authenticated, request, poll, recent, runRecipe } from "./engine.js";

const game = () => must(pick(games()), "published synthetic game exists");
function get(flow, path, portal = "customer", name = path) {
  return request(flow, "GET", path, null, { portal, name });
}
/** @param {string} flow @param {string} path @param {'customer'|'admin'|'booster'} portal */
function visit(flow, path, portal = "customer") {
  const r = page(path, {
    flow,
    step: "document",
    portal,
    name: path.replace(/[0-9a-f]{8}-[0-9a-f-]+/g, "{id}"),
    keepBody: true,
    expect: [200],
  });
  must(r.ok && String(r.res.body).includes("<html"), "portal document rendered");
  assetsFrom(r.res, { flow, portal });
  think(1, 4);
}
function checkFigures(figures) {
  must(
    typeof figures.support_24_7 === "boolean" &&
      figures.service_floors &&
      typeof figures.service_floors === "object" &&
      !Array.isArray(figures.service_floors),
    "published figures include support and per-service floors",
  );
  for (const key of ["boost", "shop", "accounts"]) {
    const value = figures.service_floors[key];
    must(
      value === undefined || (Number.isInteger(value) && value >= 0),
      "service floor is an attained nonnegative count",
    );
  }
}
export function publicBrowse() {
  anonymous("customer");
  if (Math.random() < 0.6) resetAssetCache();
  visit("public", "/");
  get("public", "/api/v1/catalog/games");
  get("public", "/api/v1/site/metrics");
  checkFigures(get("public", "/api/v1/site/figures"));
  visit("public", "/games");
  visit("public", "/contact");
}
export function gameBrowse() {
  anonymous("customer");
  const g = game();
  visit("game", `/games/${g.slug}`);
  get("game", `/api/v1/catalog/games/${g.slug}`, "customer", "/api/v1/catalog/games/{slug}");
  get("game", `/api/v1/catalog/games/${g.slug}/discovery`, "customer", "/api/v1/catalog/games/{slug}/discovery");
  checkFigures(
    get("game", `/api/v1/catalog/games/${g.slug}/figures`, "customer", "/api/v1/catalog/games/{slug}/figures"),
  );
  visit("game", `/games/${g.slug}/services/${g.services[0].key}`);
  visit("game", `/games/${g.slug}/packages/${g.packages[0].key}`);
}
export function shopBrowse() {
  anonymous("customer");
  const g = game();
  visit("shop", `/games/${g.slug}/shop`);
  get("shop", `/api/v1/games/${g.slug}/shop/filters`, "customer", "/api/v1/games/{slug}/shop/filters");
  for (const sort of ["", "price_asc", "price_desc"])
    get("shop", `/api/v1/games/${g.slug}/shop?sort=${sort}`, "customer", "/api/v1/games/{slug}/shop");
  const p = must(pick(catalog().shop_products), "shop fixture exists");
  get("shop", `/api/v1/games/${p.game}/shop/${p.id}`, "customer", "/api/v1/games/{slug}/shop/{id}");
}
export function accountBrowse() {
  anonymous("customer");
  visit("accounts", "/accounts");
  get("accounts", "/api/v1/accounts");
  get("accounts", "/api/v1/accounts/games");
  const p = must(pick(catalog().listings), "account fixture exists");
  get("accounts", `/api/v1/accounts/${p.id}`, "customer", "/api/v1/accounts/{id}");
  get("accounts", `/api/v1/games/${p.game}/wanted-accounts`, "customer", "/api/v1/games/{slug}/wanted-accounts");
  visit("accounts", `/games/${p.game}/accounts/${p.id}`);
}
export function newsBrowse() {
  anonymous("customer");
  const n = must(pick(catalog().news), "news fixture exists");
  visit("news", `/games/${n.game}/news`);
  visit("news", `/games/${n.game}/news/${n.slug}`);
  get("news", `/api/v1/games/${n.game}/news/${n.slug}`, "customer", "/api/v1/games/{slug}/news/{article}");
}
export function estimate() {
  anonymous("customer");
  const g = game();
  const e = g.estimates[0];
  const body = { release_id: g.release_id, service: e.service, stage: "estimate", answers: e.answers };
  request("estimate", "POST", `/api/v1/catalog/games/${g.slug}/validate`, body, {
    name: "/api/v1/catalog/games/{slug}/validate",
  });
  const r = request(
    "estimate",
    "POST",
    `/api/v1/catalog/games/${g.slug}/estimate`,
    { release_id: g.release_id, service: e.service, answers: e.answers },
    { name: "/api/v1/catalog/games/{slug}/estimate" },
  );
  must(r !== null, "estimate returned");
}
export function signin() {
  anonymous("customer");
  const email = freshSigninAddress();
  const start = Date.now();
  const challenge = request(
    "signin",
    "POST",
    "/api/v1/auth/portals/customer/email/request",
    { email, purpose: "login", accept_terms: true, terms_version: __ENV.LT_ENV_MARKER },
    { expect: [202] },
  );
  const code = must(waitForCode(email, start), "isolated sign-in code received");
  request("signin", "POST", "/api/v1/auth/portals/customer/email/verify", {
    challenge_id: challenge.challenge_id,
    code,
  });
  const me = get("signin", "/api/v1/me");
  must(me, "signed-in profile exists");
  refreshAnonymousCsrf("customer");
  must(
    api.post("/api/v1/auth/portals/customer/logout", null, { flow: "signin", step: "logout", expect: [204] }).ok,
    "measured sign-in logout succeeded",
  );
  anonymous("customer");
}
export function google() {
  // Full browser navigation/PKCE/nonce simulation is in browser/isolated.spec.mjs.
  // HTTP population measures the real start + callback with a local OIDC grant.
  anonymous("customer");
  const email = freshSigninAddress();
  const start = request("google", "POST", "/api/v1/auth/portals/customer/google/start", {
    purpose: "login",
    accept_terms: true,
    terms_version: __ENV.LT_ENV_MARKER,
  });
  const grant = control(__ENV.LT_STUB_GOOGLE_CONTROL, "POST", "/__control/grants", { email }, "google.grant");
  must(grant.status === 200, "Google stub grant created");
  const url = start.authorization_url ?? start.url;
  must(
    typeof url === "string" && url.startsWith("https://accounts.google.com/"),
    "Google authorize URL bound to issuer",
  );
  const resolved = control(
    __ENV.LT_STUB_GOOGLE_CONTROL,
    "POST",
    "/__control/authorize",
    { url, grant: grant.json.grant },
    "google.authorize",
  );
  must(resolved.status === 200, "Google simulated authorization");
  const callback = resolved.json.callback;
  must(
    callback.startsWith(__ENV.LT_ORIGIN_CUSTOMER + "/api/v1/auth/portals/customer/google/callback?"),
    "Google callback bound to customer portal",
  );
  const r = api.get(callback.slice(__ENV.LT_ORIGIN_CUSTOMER.length), {
    flow: "google",
    step: "callback",
    name: "/api/v1/auth/portals/{portal}/google/callback",
    expect: [303],
  });
  must(r.ok, "Google callback accepted");
  get("google", "/api/v1/me");
  anonymous("customer");
}
function createOrder(kind) {
  const flow = "order_" + kind;
  authenticated();
  const g = game();
  const pkg = g.packages[0];
  const body = {
    request_key: uuid(),
    release_id: g.release_id,
    slug: g.slug,
    service: g.estimates[0].service,
    package: kind === "package" ? pkg.key : "",
    variant: kind === "package" ? pkg.variant : "",
    kind,
    answers: g.estimates[0].answers,
    coupon_code: "",
    accept_terms: true,
    terms_version: __ENV.LT_ENV_MARKER,
    expected_amount: kind === "package" ? pkg.amount : "",
    expected_coupon_version: 0,
  };
  const r = request(flow, "POST", "/api/v1/orders", body);
  must(r.order?.id, "created order identity");
  must(r.order.kind === kind, "created order kind");
  const detail = get(flow, `/api/v1/orders/${r.order.id}`, "customer", "/api/v1/orders/{id}");
  must(detail.order.id === r.order.id, "created order readback");
  get(flow, `/api/v1/me/order-requests/${body.request_key}`, "customer", "/api/v1/me/order-requests/{key}");
  const cancelled = request(
    flow,
    "POST",
    `/api/v1/orders/${r.order.id}/cancel`,
    {
      version: detail.order.version,
      quote_id: "",
      accept_terms: false,
      terms_version: __ENV.LT_ENV_MARKER,
      message: "Synthetic unpaid order cleanup",
    },
    { name: "/api/v1/orders/{id}/cancel" },
  );
  must(cancelled.order.state === "cancelled", "unpaid synthetic order cleaned up");
}
export const orderCustom = () => createOrder("custom");
export const orderPackage = () => createOrder("package");
export function checkout() {
  const p = poolMember("unpaid_package", "checkout");
  authenticated("customer", p.customer);
  prepareCheckout("checkout", p);
}
export function payment() {
  const p = poolMember("checkout_ready", "payment");
  authenticated("customer", p.customer);
  const fresh = prepareTopup("payment", p);
  const start = Date.now();
  const paid = nowpayments.pay(fresh.invoice_id, { status: "finished", deliver: "push", duplicates: 2 });
  must(paid.status === 200, "stub callback delivered");
  awaitTopup("payment", fresh);
  settleCheckout("payment", p);
  const r = request("payment", "GET", `/api/v1/orders/${p.id}`, null, { name: "/api/v1/orders/{id}" });
  must(r.order.id === p.id && r.contract.payment_state === "settled", "paid order identity and settlement");
  paidVisible.add(Date.now() - start, { flow: "payment" });
  const stats = nowpayments.invoices({ attempt_id: fresh.attempt_id });
  must(stats.json?.invoices?.length === 1, "single invoice after duplicate signal");
}

const ownedConversations = {};
function conversationFor(flow, identity) {
  if (ownedConversations[identity.email]) return ownedConversations[identity.email];
  const c = request(flow, "POST", "/api/v1/conversations", {
    request_key: uuid(),
    kind: "presales",
    order_id: "",
    subject: "Synthetic load-test support",
    slug: game().slug,
  });
  must(c.id, "conversation identity");
  ownedConversations[identity.email] = c;
  return c;
}
export function conversation() {
  const identity = authenticated();
  const c = conversationFor("conversation", identity);
  typing(30);
  const start = Date.now();
  const message = request(
    "conversation",
    "POST",
    `/api/v1/conversations/${c.id}/messages`,
    { request_key: uuid(), body: "Synthetic load-test message only.", visibility: "public", attachments: [] },
    { name: "/api/v1/conversations/{id}/messages" },
  );
  const messages = get(
    "conversation",
    `/api/v1/conversations/${c.id}/messages?after=${Math.max(0, message.sequence - 1)}`,
    "customer",
    "/api/v1/conversations/{id}/messages",
  );
  must(
    messages.messages?.some((x) => x.id === message.id),
    "message persisted",
  );
  chatVisible.add(Date.now() - start, { flow: "conversation" });
  const stream = streamOnce(`/api/v1/conversations/${c.id}/stream`, {
    flow: "conversation",
    name: "/api/v1/conversations/{id}/stream",
  });
  must(stream.ok && parseEvents(String(stream.res.body)).length > 0, "bounded SSE stream decoded");
}
export function media() {
  const identity = authenticated();
  const c = conversationFor("media", identity);
  const start = Date.now();
  const image = uploadMedia({ conversation_id: c.id }, /** @type {"small"|"medium"|"max"} */ (CFG.mediaSize), {
    flow: "media",
  });
  must(image?.state === "ready", "real scanner accepted synthetic PNG");
  scanReady.add(Date.now() - start, { flow: "media" });
  // This journey intentionally exercises scanning without attaching evidence.
  // Discard it after verification so long runs do not exhaust real user quotas.
  request("media", "POST", `/api/v1/media/${image.id}/remove`, null, {
    name: "/api/v1/media/{id}/remove",
    expect: [204],
    parse: false,
  });
}
const customerPaths = [
  "/api/v1/me",
  "/api/v1/me/overview",
  "/api/v1/me/favorites",
  "/api/v1/me/notifications",
  "/api/v1/orders",
  "/api/v1/conversations",
  "/api/v1/submissions",
  "/api/v1/availability",
  "/api/v1/privacy/requests",
];
export function customerWorkspace() {
  authenticated();
  for (const path of customerPaths) {
    get("customer_workspace", path);
    think(0.2, 1);
  }
  visit("customer_workspace", "/orders");
}
export function adminWorkspace() {
  authenticated("admin");
  for (const path of [
    "/api/v1/admin/orders",
    "/api/v1/admin/catalog/games",
    "/api/v1/admin/shop/products",
    "/api/v1/admin/shop/suppliers",
    "/api/v1/admin/shop/price-sync",
    "/api/v1/admin/finance",
    "/api/v1/admin/jobs",
    "/api/v1/admin/media",
    "/api/v1/admin/discounts",
  ]) {
    get("admin_workspace", path, "admin");
    think(0.3, 1);
  }
  visit("admin_workspace", "/", "admin");
}
export function boosterWorkspace() {
  authenticated("booster");
  for (const path of [
    "/api/v1/portal/booster",
    "/api/v1/booster/fulfillment",
    "/api/v1/booster/calendar",
    "/api/v1/booster/calendar/sessions",
  ])
    get("booster_workspace", path, "booster");
  visit("booster_workspace", "/", "booster");
}
export const journeys = {
  public: publicBrowse,
  video_playback: publicVideoPlayback,
  game: gameBrowse,
  shop: shopBrowse,
  accounts: accountBrowse,
  news: newsBrowse,
  estimate,
  signin,
  google,
  order_custom: orderCustom,
  order_package: orderPackage,
  checkout,
  payment,
  conversation,
  media,
  customer_workspace: customerWorkspace,
  admin_workspace: adminWorkspace,
  booster_workspace: boosterWorkspace,
};
Object.assign(journeys, {
  supplier_purchase: supplierPurchase,
  fazercards_purchase: fazerPurchase,
  supplier_reconciliation: supplierReconciliation,
  payment_signals: paymentSignals,
  worker: () => reconcilePayment(),
  finance,
  readiness,
});
for (const name of [
  "report_admin",
  "order_reject_admin",
  "order_cancel_admin",
  "coupon",
  "order_quote",
  "order_decline",
  "price_alert",
  "news_admin",
  "support_admin",
  "supplier_admin",
  "content_admin",
  "customer_admin",
  "booking",
  "cases",
  "account_delivery",
  "shop_purchase",
  "account_purchase",
  "submission",
  "forms",
  "availability",
  "reviews",
  "privacy",
  "discounts",
  "fulfillment",
  "seller_resale",
  "catalog_admin",
  "shop_admin",
  "wanted_admin",
  "privacy_admin",
  "discount_admin",
  "booster_work",
  "booster_calendar",
])
  journeys[name] = () => runRecipe(name);
