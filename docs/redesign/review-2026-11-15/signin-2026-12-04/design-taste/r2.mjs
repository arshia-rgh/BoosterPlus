import { chromium } from "/Users/arshia/Projects/sites/boosting/frontend/node_modules/playwright/index.mjs";
const BASE = "http://127.0.0.1:4517";
const OUT = process.argv[2];
const json = (o) => console.log(JSON.stringify(o));
async function mock(page, portal, delay = 0) {
  let first = true;
  await page.route("**/*", (r) => (r.request().method() === "GET" ? r.fallback() : r.abort()));
  await page.route(`**/api/v1/auth/portals/${portal}/**`, async (route) => {
    if (new URL(route.request().url()).pathname.endsWith("/session")) {
      if (first && delay) await new Promise((d) => setTimeout(d, delay));
      first = false;
      return route.fulfill({ json: { portal, user: null, csrf_token: "fixture".repeat(10), google_enabled: true, google_linked: false, mfa_required: false, capabilities: [], terms_version: "fixture", terms_url: "/terms" } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
}
const b = await chromium.launch({ args: ["--disable-gpu"] });
// A. play -> still continuity: sample brand + svg pixels every frame 0..2000 ms after play
for (const portal of ["customer", "admin"]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage(); await mock(p, portal);
  await p.goto(BASE + (portal === "admin" ? "/admin/login" : "/login"), { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => document.querySelector(".sign-in-brand")?.dataset.brand === "play", null, { timeout: 8000 });
  const log = await p.evaluate(() => new Promise((done) => {
    const s = document.querySelector(".sign-in-brand"); const t0 = performance.now(); const out = []; let last;
    const parts = [...s.querySelectorAll(".brand-p,.brand-shard,.brand-arc-a,.brand-arc-b")];
    (function f() { const t = performance.now() - t0;
      const st = parts.map((e) => { const cs = getComputedStyle(e); return cs.opacity + "|" + cs.transform; }).join(";");
      const k = s.dataset.brand + " " + st; if (k !== last) { out.push([Math.round(t), s.dataset.brand, st.slice(0, 160)]); last = k; }
      if (t < 2200) requestAnimationFrame(f); else done(out); })();
  }));
  const tail = log.slice(-3);
  json({ t: "settle", portal, changes: log.length, flipAt: log.find((x) => x[1] === "still")?.[0], tail });
  await c.close();
}
// B. slow session 5 s: stage ends still, mint parts never drop below 1 after the 4 s reveal
{
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage(); await mock(p, "customer", 5000);
  await p.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
  const r = await p.evaluate(() => new Promise((done) => {
    const t0 = performance.now(); let minAfter = 1, svgAt4500 = null, brands = new Set();
    (function f() { const t = performance.now() - t0; const s = document.querySelector(".sign-in-brand");
      if (s) { brands.add(s.dataset.brand); const svg = s.querySelector("svg");
        if (t > 4300) { const o = Math.min(+getComputedStyle(svg).opacity, ...[...s.querySelectorAll(".brand-p,.brand-arc-a,.brand-arc-b,.brand-shard")].map((e) => +getComputedStyle(e).opacity)); minAfter = Math.min(minAfter, o); }
        if (t > 4500 && svgAt4500 === null) svgAt4500 = getComputedStyle(svg).opacity; }
      if (t < 7500) requestAnimationFrame(f); else done({ minAfter, svgAt4500, brands: [...brands], final: s?.dataset.brand }); })();
  }));
  json({ t: "slow", ...r });
  await c.close();
}
await b.close();
