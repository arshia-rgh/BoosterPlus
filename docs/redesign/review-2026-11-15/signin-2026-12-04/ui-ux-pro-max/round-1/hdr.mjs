import { createRequire } from "node:module";
const require = createRequire("/Users/arshia/Projects/sites/boosting/frontend/package.json");
const { chromium } = require("@playwright/test");
const b = await chromium.launch({ args: ["--disable-gpu"] });
for (const lang of ["en", "ru", "fr", "id", "ar", "ja", "zh-Hans"]) for (const w of [1024, 1440]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 } });
  const p = await ctx.newPage();
  await p.route("**/*", (r) => (["GET", "HEAD"].includes(r.request().method()) ? r.fallback() : r.abort()));
  await p.route("**/api/v1/auth/portals/admin/session", (r) => r.fulfill({ json: { portal: "admin", user: null, csrf_token: "fixture".repeat(10), google_enabled: true, google_linked: false, mfa_required: false, capabilities: [], terms_version: "f", terms_url: "/terms" } }));
  await p.goto(`http://127.0.0.1:4391/admin/login?lang=${lang}`);
  await p.waitForFunction(() => document.querySelector(".sign-in-brand")?.getAttribute("data-brand") !== "wait", null, { timeout: 15000 });
  const r = await p.evaluate(() => { const h = document.querySelector("header, [role=banner]").getBoundingClientRect(); const s = document.querySelector(".sign-in-brand svg").getBoundingClientRect(); return { lang: document.documentElement.lang, header: Math.round(h.height), logoMid: Math.round(s.y + s.height / 2), viewMid: Math.round((h.bottom + innerHeight) / 2), scrollH: document.documentElement.scrollHeight }; });
  console.log(w, JSON.stringify(r));
  await ctx.close();
}
await b.close();
