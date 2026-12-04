import { chromium } from "/Users/arshia/Projects/sites/boosting/frontend/node_modules/playwright/index.mjs";
const BASE = "http://127.0.0.1:4517";
const b = await chromium.launch({ args: ["--disable-gpu"], ignoreDefaultArgs: ["--hide-scrollbars"] });
for (const [portal, path] of [["customer","/login"],["admin","/admin/login"],["booster","/booster/login"]]) for (const [w,h] of [[1440,900],[1030,1200],[1040,1200],[1024,768]]) {
  const c = await b.newContext({ viewport: { width: w, height: h } });
  const p = await c.newPage();
  await p.route("**/*", (r) => (r.request().method() === "GET" ? r.fallback() : r.abort()));
  await p.route(`**/api/v1/auth/portals/${portal}/**`, (route) => new URL(route.request().url()).pathname.endsWith("/session") ? route.fulfill({ json: { portal, user: null, csrf_token: "fixture".repeat(10), google_enabled: true, google_linked: false, mfa_required: false, capabilities: [], terms_version: "fixture", terms_url: "/terms" } }) : route.fulfill({ status: 404, json: {} }));
  await p.goto(BASE + path, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
  const m = await p.evaluate(() => ({ client: document.documentElement.clientWidth, layout: document.querySelector(".sign-in-layout").getBoundingClientRect().width, split: getComputedStyle(document.querySelector(".sign-in-brand")).display !== "none", scroll: document.documentElement.scrollHeight - innerHeight }));
  console.log(JSON.stringify({ portal, w, h, ...m }));
  await c.close();
}
await b.close();
