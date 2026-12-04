// Local loopback load driver (see README.md beside this file). It talks to API
// processes on 127.0.0.1 only, the way the storefront server does: with the
// proxy key and a forwarded client address. It is not the isolated suite.
import http from "k6/http";
import exec from "k6/execution";
import { check } from "k6";
import { Counter } from "k6/metrics";
import { isProductionHost } from "../k6/lib/core/hostguard.js";

const targets = (__ENV.LT_LOCAL_TARGETS || "http://127.0.0.1:18080").split(",");
for (const target of targets) {
  const host = /^http:\/\/([^/:]+):\d+$/u.exec(target)?.[1];
  // Loopback only: stricter than the shared guard, which is still consulted.
  if (host !== "127.0.0.1" || isProductionHost(host)) throw new Error(`refused non-loopback target ${target}`);
}
const fixtures = JSON.parse(open(__ENV.LT_LOCAL_FIXTURES));
const proxyKey = __ENV.PROXY_SHARED_KEY;
const origin = "http://127.0.0.1:5173";
const rate = Number(__ENV.LT_LOCAL_RATE || 20); // public journeys per second at the plateau
const hold = __ENV.LT_LOCAL_HOLD || "60s";
const limited = new Counter("lt_rate_limited");
const failed = new Counter("lt_failed");

const stages = (peak) => [
  { target: peak, duration: "15s" },
  { target: peak, duration: hold },
  { target: 0, duration: "5s" },
];
const arrival = (execName, peak, vus) => ({
  executor: "ramping-arrival-rate",
  exec: execName,
  startRate: 1,
  timeUnit: "1s",
  preAllocatedVUs: vus,
  maxVUs: vus * 4,
  stages: stages(peak),
});
export const options = {
  discardResponseBodies: false,
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max", "count"],
  scenarios: {
    browse: arrival("browse", rate, 50),
    customer: arrival("customer", Math.max(1, Math.round(rate / 4)), 50),
    writer: arrival("writer", Math.max(1, Math.round(rate / 20)), 20),
  },
  // Every endpoint gets its own sub-metric line in the summary.
  thresholds: Object.fromEntries(
    [
      "games",
      "game",
      "site_figures",
      "game_figures",
      "shop_list",
      "shop_filters",
      "shop_item",
      "accounts_list",
      "account",
      "news_list",
      "news_article",
      "session",
      "overview",
      "orders",
      "wallet_balance",
      "notifications",
      "conversations",
      "estimate",
      "order_create",
      "order_detail",
      "conversation_create",
      "message_send",
      "messages",
    ].map((name) => [`http_req_duration{name:${name}}`, ["max>=0"]]),
  ),
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const base = () => targets[exec.scenario.iterationInTest % targets.length];
function headers(ip, cookie, write) {
  const h = { "X-Booster-Proxy-Key": proxyKey, "X-Booster-Client-Ip": ip };
  if (cookie) h.Cookie = cookie;
  if (write) Object.assign(h, { Origin: origin, "Content-Type": "application/json", "X-Csrf-Token": write });
  return h;
}
function send(method, name, path, ip, cookie, body, csrf) {
  const res = http.request(method, base() + path, body ? JSON.stringify(body) : null, {
    headers: headers(ip, cookie, csrf),
    tags: { name },
    timeout: "20s",
  });
  if (res.status === 429) limited.add(1, { name });
  else if (res.status < 200 || res.status >= 300) {
    failed.add(1, { name, status: String(res.status) });
    if (__ENV.LT_LOCAL_DEBUG) console.error(`${name} ${res.status} ${String(res.body).slice(0, 160)}`);
  }
  check(res, { ok: (r) => r.status >= 200 && r.status < 300 }, { name });
  return res;
}
const uuid = () =>
  "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/gu, () => Math.floor(Math.random() * 16).toString(16));

// An anonymous visitor: home, game hub, then one service.
export function browse() {
  const ip = `10.88.${exec.scenario.iterationInTest % 250}.${1 + (exec.vu.idInTest % 250)}`;
  const g = fixtures.game;
  send("GET", "games", "/api/v1/catalog/games", ip);
  send("GET", "site_figures", "/api/v1/site/figures", ip);
  send("GET", "game", `/api/v1/catalog/games/${g}`, ip);
  send("GET", "game_figures", `/api/v1/catalog/games/${g}/figures`, ip);
  const roll = Math.random();
  if (roll < 0.5) {
    send("GET", "shop_list", `/api/v1/games/${g}/shop`, ip);
    send("GET", "shop_filters", `/api/v1/games/${g}/shop/filters`, ip);
    send("GET", "shop_item", `/api/v1/games/${g}/shop/${pick(fixtures.products)}`, ip);
  } else if (roll < 0.75) {
    send("GET", "accounts_list", `/api/v1/accounts?slug=${g}`, ip);
    send("GET", "account", `/api/v1/accounts/${pick(fixtures.listings)}`, ip);
  } else {
    send("GET", "news_list", `/api/v1/games/${g}/news`, ip);
    send("GET", "news_article", `/api/v1/games/${g}/news/${pick(fixtures.articles)}`, ip);
  }
}

const cookieOf = (c) => `bp-customer-session=${c.token}; bp-customer-browser=${c.browser}`;

// A signed-in customer opening the workspace: the session check and panel reads.
export function customer() {
  const c = fixtures.customers[exec.scenario.iterationInTest % fixtures.customers.length];
  const cookie = cookieOf(c);
  send("GET", "session", "/api/v1/auth/session", c.ip, cookie);
  send("GET", "overview", "/api/v1/me/overview", c.ip, cookie);
  send("GET", "orders", "/api/v1/orders", c.ip, cookie);
  send("GET", "wallet_balance", "/api/v1/wallet/balance", c.ip, cookie);
  send("GET", "notifications", "/api/v1/me/notifications", c.ip, cookie);
  send("GET", "conversations", "/api/v1/conversations", c.ip, cookie);
}

// A customer who estimates, places a custom request and asks a question.
export function writer() {
  const c = fixtures.customers[exec.scenario.iterationInTest % fixtures.customers.length];
  const cookie = cookieOf(c);
  const g = fixtures.game;
  const session = send("GET", "session", "/api/v1/auth/session", c.ip, cookie);
  const game = send("GET", "game", `/api/v1/catalog/games/${g}`, c.ip, cookie);
  if (session.status !== 200 || game.status !== 200) return;
  const csrf = session.json("csrf_token");
  const release = game.json("id");
  const answers = { mode: "solo" };
  send(
    "POST",
    "estimate",
    `/api/v1/catalog/games/${g}/estimate`,
    c.ip,
    cookie,
    { release_id: release, service: "boost", answers },
    csrf,
  );
  const order = send(
    "POST",
    "order_create",
    "/api/v1/orders",
    c.ip,
    cookie,
    {
      request_key: uuid(),
      release_id: release,
      slug: g,
      service: "boost",
      kind: "custom",
      answers,
      accept_terms: true,
      terms_version: session.json("terms_version"),
    },
    csrf,
  );
  if (order.status === 200) send("GET", "order_detail", `/api/v1/orders/${order.json("order.id")}`, c.ip, cookie);
  const thread = send(
    "POST",
    "conversation_create",
    "/api/v1/conversations",
    c.ip,
    cookie,
    { request_key: uuid(), kind: "presales", subject: "Local load test question", slug: g },
    csrf,
  );
  if (thread.status !== 200 && thread.status !== 201) return;
  const id = thread.json("id");
  send(
    "POST",
    "message_send",
    `/api/v1/conversations/${id}/messages`,
    c.ip,
    cookie,
    { request_key: uuid(), body: "Synthetic local load test message.", visibility: "public" },
    csrf,
  );
  send("GET", "messages", `/api/v1/conversations/${id}/messages`, c.ip, cookie);
}
