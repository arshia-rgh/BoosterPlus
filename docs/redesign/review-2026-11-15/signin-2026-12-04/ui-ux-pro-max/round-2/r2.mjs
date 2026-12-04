// Round 2 extras: slow-session per-frame sampling, settle to still, resize across 64rem, scroll.
import { createRequire } from "node:module";
const require = createRequire("/Users/arshia/Projects/sites/boosting/frontend/package.json");
const { chromium } = require("@playwright/test");
const BASE = process.env.BASE ?? "http://127.0.0.1:4392";
const b = await chromium.launch({ args: ["--disable-gpu"] });
async function page(portal, { w = 1440, h = 900, delay = 0, reduced } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, bypassCSP: true, ...(reduced ? { reducedMotion: "reduce" } : {}) });
  const p = await ctx.newPage();
  await p.route("**/*", (r) => (["GET", "HEAD"].includes(r.request().method()) || r.request().url().includes("/api/v1/auth/") ? r.fallback() : r.abort()));
  let first = true;
  await p.route(`**/api/v1/auth/portals/${portal}/session`, async (r) => {
    if (first && delay) await new Promise((d) => setTimeout(d, delay));
    first = false;
    await r.fulfill({ json: { portal, user: null, csrf_token: "fixture".repeat(10), google_enabled: true, google_linked: false, mfa_required: false, capabilities: [], terms_version: "f", terms_url: "/terms" } });
  });
  await p.addInitScript(() => {
    // per-frame sampler: min mint opacity after the logo was first fully visible
    window.__s = { firstFull: null, minAfterFull: 1, states: [] };
    const tick = () => {
      const st = document.querySelector(".sign-in-brand");
      if (st) {
        const svg = st.querySelector("svg");
        const so = Number(getComputedStyle(svg).opacity);
        const mint = [...st.querySelectorAll(".brand-mint path")].map((x) => Number(getComputedStyle(x).opacity));
        const m = Math.min(...mint) * so;
        const t = Math.round(performance.now());
        if (window.__s.firstFull === null && m >= 0.999) window.__s.firstFull = t;
        else if (window.__s.firstFull !== null) window.__s.minAfterFull = Math.min(window.__s.minAfterFull, m);
        const b = st.getAttribute("data-brand");
        const last = window.__s.states.at(-1);
        if (!last || last[1] !== b) window.__s.states.push([t, b]);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  return [ctx, p];
}
const paths = { customer: "/login", admin: "/admin/login", booster: "/booster/login" };
for (const delay of [0, 3500, 3950, 4100, 5000]) {
  const [ctx, p] = await page("customer", { delay });
  await p.goto(BASE + "/login");
  await p.waitForTimeout(delay + 2200);
  const r = await p.evaluate(() => ({ ...window.__s, anims: [...document.querySelectorAll(".sign-in-brand path, .sign-in-brand svg")].flatMap((x) => x.getAnimations()).length }));
  console.log(`delay ${delay}`, JSON.stringify(r));
  await ctx.close();
}
// staff portals with a 5 s session
for (const portal of ["admin", "booster"]) {
  const [ctx, p] = await page(portal, { delay: 5000 });
  await p.goto(BASE + paths[portal]);
  await p.waitForTimeout(7200);
  console.log(`delay 5000 ${portal}`, JSON.stringify(await p.evaluate(() => window.__s)));
  await ctx.close();
}
// resize: settle at 1440, shrink to 900, grow back -> no replay
{
  const [ctx, p] = await page("customer");
  await p.goto(BASE + "/login");
  await p.waitForTimeout(2000);
  await p.setViewportSize({ width: 900, height: 900 });
  await p.waitForTimeout(300);
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(150);
  const r = await p.evaluate(() => ({ brand: document.querySelector(".sign-in-brand").getAttribute("data-brand"), anims: [...document.querySelectorAll(".sign-in-brand path")].flatMap((x) => x.getAnimations()).length, minAfterFull: window.__s.minAfterFull, states: window.__s.states }));
  console.log("resize 1440->900->1440", JSON.stringify(r));
  await ctx.close();
}
// start below the split, settle, then grow into it
{
  const [ctx, p] = await page("admin", { w: 900 });
  await p.goto(BASE + "/admin/login");
  await p.waitForTimeout(2000);
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(150);
  const r = await p.evaluate(() => ({ brand: document.querySelector(".sign-in-brand").getAttribute("data-brand"), anims: [...document.querySelectorAll(".sign-in-brand path")].flatMap((x) => x.getAnimations()).length, svgOpacity: getComputedStyle(document.querySelector(".sign-in-brand svg")).opacity }));
  console.log("admin 900->1440", JSON.stringify(r));
  await ctx.close();
}
// scroll: tall windows where the card fits
for (const [portal, path] of Object.entries(paths)) for (const [w, h] of [[1440, 900], [1440, 1200], [1024, 768], [1280, 1000]]) {
  const [ctx, p] = await page(portal, { w, h });
  await p.goto(BASE + path);
  await p.waitForTimeout(1600);
  const r = await p.evaluate(() => { const pn = document.querySelector(".sign-in-panel").getBoundingClientRect(); const mb = parseFloat(getComputedStyle(document.querySelector(".sign-in-panel")).marginBlockEnd); return { scrollH: document.documentElement.scrollHeight, innerH: innerHeight, need: Math.ceil(pn.bottom + scrollY + mb), clientW: document.documentElement.clientWidth }; });
  console.log(`scroll ${portal} ${w}x${h}`, JSON.stringify(r));
  await ctx.close();
}
await b.close();
