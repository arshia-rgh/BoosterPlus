import { chromium } from "/Users/arshia/Projects/sites/boosting/frontend/node_modules/playwright/index.mjs";
const BASE = "http://127.0.0.1:4517";
const OUT = process.argv[2];
const portals = { customer: "/login", admin: "/admin/login", booster: "/booster/login" };
const json = (o) => console.log(JSON.stringify(o));
async function mock(page, portal, delay = 0) {
  let first = true;
  await page.route("**/*", (r) => (r.request().method() === "GET" ? r.fallback() : r.abort()));
  await page.route(`**/api/v1/auth/portals/${portal}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/session")) {
      if (first && delay) await new Promise((d) => setTimeout(d, delay));
      first = false;
      return route.fulfill({ json: { portal, user: null, csrf_token: "fixture".repeat(10), google_enabled: true, google_linked: false, mfa_required: false, capabilities: [], terms_version: "fixture", terms_url: "/terms" } });
    }
    return route.fulfill({ status: 404, json: { code: "not_found" } });
  });
}
async function measure(page) {
  return page.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
    const stage = document.querySelector(".sign-in-brand"), svg = stage?.querySelector("svg"), panel = document.querySelector(".sign-in-panel");
    const header = document.querySelector("header, .admin-topbar");
    const hb = header?.getBoundingClientRect();
    const sb = svg?.getBoundingClientRect();
    const top = Math.max(0, hb ? hb.bottom : 0);
    return {
      brand: stage?.dataset.brand, stageDisplay: stage && getComputedStyle(stage).display,
      stage: r(stage), svg: r(svg), panel: r(panel), header: hb && Math.round(hb.bottom),
      svgCentreOff: sb && Math.round(((sb.top + sb.bottom) / 2) - (top + innerHeight) / 2),
      mark: getComputedStyle(document.querySelector(".sign-in-mark")).display,
      scroll: document.documentElement.scrollHeight - innerHeight,
      overflowX: document.documentElement.scrollWidth - innerWidth,
      stageBg: stage && getComputedStyle(stage).backgroundColor,
      ground: getComputedStyle(document.body).backgroundColor,
    };
  });
}
const b = await chromium.launch({ args: ["--disable-gpu"] });
// 1. geometry + CLS
for (const [portal, path] of Object.entries(portals)) for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [1023, 768], [768, 1024], [1920, 1080]]) {
  const c = await b.newContext({ viewport: { width: w, height: h } });
  const p = await c.newPage();
  await mock(p, portal);
  await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); });
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(1600);
  const m = await measure(p);
  m.cls = await p.evaluate(() => +window.__cls.toFixed(4));
  json({ t: "geo", portal, w, h, ...m });
  if (w === 1920 || (w === 1280)) await p.screenshot({ path: `${OUT}/${portal}-${w}.png` });
  await c.close();
}
// 2. tall viewport: does the split page scroll when the card fits?
for (const [portal, path] of Object.entries(portals)) {
  const c = await b.newContext({ viewport: { width: 1440, height: 1200 } });
  const p = await c.newPage(); await mock(p, portal);
  await p.goto(BASE + path, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
  json({ t: "tall", portal, ...(await measure(p)) });
  await c.close();
}
// 3. sticky on admin/booster 1440x800: scroll to bottom
for (const portal of ["admin", "booster", "customer"]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 700 } });
  const p = await c.newPage(); await mock(p, portal);
  await p.goto(BASE + portals[portal], { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
  const before = await measure(p);
  await p.evaluate(() => scrollTo(0, 1e5)); await p.waitForTimeout(300);
  const after = await measure(p);
  json({ t: "sticky", portal, before: before.svg, beforeOff: before.svgCentreOff, after: after.svg, afterOff: after.svgCentreOff, header: after.header, scroll: after.scroll });
  await p.screenshot({ path: `${OUT}/sticky-${portal}.png` });
  await c.close();
}
// 4. motion timeline with a delayed session: wait state, then animations
for (const portal of ["customer", "admin"]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage(); await mock(p, portal, 1500);
  await p.goto(BASE + portals[portal], { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(700);
  const during = await p.evaluate(() => { const s = document.querySelector(".sign-in-brand"); return { brand: s?.dataset.brand, svgOpacity: getComputedStyle(s.querySelector("svg")).opacity, anims: s.querySelectorAll("path").length && document.getAnimations().filter((a) => s.contains(a.effect?.target)).length }; });
  await p.waitForFunction(() => document.querySelector(".sign-in-brand")?.dataset.brand !== "wait", null, { timeout: 8000 });
  const t0 = Date.now();
  const anims = await p.evaluate(() => { const s = document.querySelector(".sign-in-brand"); return document.getAnimations().filter((a) => s.contains(a.effect?.target)).map((a) => ({ name: a.animationName, end: a.effect.getComputedTiming().endTime })); });
  // frames of the logo at 0..1300
  const shots = [];
  for (const t of [0, 150, 300, 450, 600, 800, 1000, 1300]) {
    await p.evaluate((t) => { const s = document.querySelector(".sign-in-brand"); for (const a of document.getAnimations()) if (s.contains(a.effect?.target)) { a.pause(); a.currentTime = t; } }, t);
    await p.locator(".sign-in-brand svg").screenshot({ path: `${OUT}/f-${portal}-${String(t).padStart(4, "0")}.png` });
  }
  json({ t: "motion", portal, during, brand: await p.evaluate(() => document.querySelector(".sign-in-brand").dataset.brand), anims });
  await c.close();
}
// 5. motion off
for (const [label, opts, init] of [
  ["reduced", { reducedMotion: "reduce" }, null],
  ["forced", { forcedColors: "active" }, null],
  ["account-reduce", {}, () => localStorage.setItem("playora.motion", "reduce")],
  ["scenes-off", {}, () => localStorage.setItem("playora.scenes", "off")],
]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const p = await c.newPage(); await mock(p, "customer");
  if (init) await p.addInitScript(init);
  await p.goto(BASE + "/login", { waitUntil: "networkidle" }); await p.waitForTimeout(300);
  const m = await p.evaluate(() => { const s = document.querySelector(".sign-in-brand"); return { brand: s.dataset.brand, anims: document.getAnimations().filter((a) => s.contains(a.effect?.target) && a.playState === "running").length, svgOpacity: getComputedStyle(s.querySelector("svg")).opacity, fill: getComputedStyle(s.querySelector(".brand-p")).fill, arcOpacity: getComputedStyle(s.querySelector(".brand-arc-a")).opacity }; });
  json({ t: "off", label, ...m });
  if (label === "forced") await p.screenshot({ path: `${OUT}/forced-1440.png` });
  await c.close();
}
// 6. mobile 390 (Pixel-ish)
for (const [portal, path] of Object.entries(portals)) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
  const p = await c.newPage(); await mock(p, portal);
  await p.goto(BASE + path, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
  json({ t: "phone", portal, ...(await measure(p)) });
  await c.close();
}
await b.close();
