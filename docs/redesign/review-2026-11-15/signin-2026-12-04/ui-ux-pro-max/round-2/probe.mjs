// ui-ux-pro-max round 1 probe for the split sign-in (scratch build on :4391).
// Synthetic sessions only; every non-auth API request is answered 404 locally.
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync } from "node:fs";
const require = createRequire("/Users/arshia/Projects/sites/boosting/frontend/package.json");
const { chromium } = require("@playwright/test");
const axeSource = require("fs").readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const BASE = process.env.BASE ?? "http://127.0.0.1:4392";
const OUT = new URL("./out/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const which = process.argv[2] ?? "all";

const portals = { customer: "/login", admin: "/admin/login", booster: "/booster/login" };
const user = (portal) => ({ portal, email_verified: true, deleted: false, id: "p", email: "p@example.test",
  display_name: "P", role: portal === "customer" ? "customer" : portal === "admin" ? "administrator" : "booster",
  staff_alias: "", suspended: false, mfa_enabled: true, notify_updates: false });

async function mock(page, portal, delay = 0) {
  let first = true;
  await page.route(`**/api/v1/auth/portals/${portal}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/session")) {
      if (first && delay) await new Promise((r) => setTimeout(r, delay));
      first = false;
      return route.fulfill({ json: { portal, user: null, csrf_token: "fixture".repeat(10), google_enabled: true,
        google_linked: false, mfa_required: false, capabilities: [], terms_version: "f", terms_url: "/terms" } });
    }
    return route.fulfill({ status: 404, json: { code: "not_found" } });
  });
  await page.route("**/*", (route) => {
    const m = route.request().method();
    if (m !== "GET" && m !== "HEAD" && !route.request().url().includes("/api/v1/auth/")) return route.abort();
    return route.fallback();
  });
}

const log = [];
const note = (k, v) => { log.push({ k, v }); console.log(k, JSON.stringify(v)); };

const browser = await chromium.launch({ args: ["--disable-gpu"] });
async function fresh(opts = {}) {
  const ctx = await browser.newContext({ bypassCSP: true, ...opts });
  return [ctx, await ctx.newPage()];
}
const ready = (page) => page.waitForFunction(() => document.querySelector(".sign-in-brand")?.getAttribute("data-brand") !== "wait", null, { timeout: 15000 });

// 1 · Scroll overflow and geometry at a tall viewport (card fits): is the page forced to scroll?
if (which === "all" || which === "geo") {
  for (const [portal, path] of Object.entries(portals)) {
    for (const [w, h] of [[1440, 900], [1440, 1200], [1280, 600], [1024, 768]]) {
      const [ctx, page] = await fresh({ viewport: { width: w, height: h } });
      await mock(page, portal);
      await page.goto(BASE + path);
      await ready(page);
      await page.waitForTimeout(1400);
      const r = await page.evaluate(() => {
        const q = (s) => document.querySelector(s)?.getBoundingClientRect();
        const banner = document.querySelector("header, [role=banner]")?.getBoundingClientRect();
        const svg = q(".sign-in-brand svg"), panel = q(".sign-in-panel"), brand = q(".sign-in-brand");
        return { scrollH: document.documentElement.scrollHeight, innerH: innerHeight, scrollW: document.documentElement.scrollWidth,
          headerBottom: banner && Math.round(banner.bottom), headerH: getComputedStyle(document.documentElement).getPropertyValue("--header-h").trim(),
          svg: svg && [svg.x, svg.y, svg.width, svg.height].map(Math.round), panel: panel && [panel.x, panel.y, panel.width, panel.height].map(Math.round),
          brand: brand && [brand.x, brand.width, brand.height].map(Math.round) };
      });
      note(`geo ${portal} ${w}x${h}`, r);
      if (w === 1280 && h === 600) await page.screenshot({ path: `${OUT}${portal}-1280x600.png` });
      // scroll to bottom: does the logo stay in view and clear of the header?
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(100);
      const s = await page.evaluate(() => {
        const svg = document.querySelector(".sign-in-brand svg")?.getBoundingClientRect();
        const banner = document.querySelector("header, [role=banner]")?.getBoundingClientRect();
        return { scrollY, svgTop: svg && Math.round(svg.top), svgBottom: svg && Math.round(svg.bottom), headerBottom: banner && Math.round(banner.bottom) };
      });
      note(`scrolled ${portal} ${w}x${h}`, s);
      await ctx.close();
    }
  }
}

// 2 · axe + accessibility tree of the stage + focus order at 1440 and 1024
if (which === "all" || which === "a11y") {
  for (const [portal, path] of Object.entries(portals)) {
    for (const w of [1440, 1024]) {
      const [ctx, page] = await fresh({ viewport: { width: w, height: 900 } });
      await mock(page, portal);
      await page.goto(BASE + path);
      await ready(page);
      await page.waitForTimeout(1400);
      await page.addScriptTag({ content: axeSource });
      const axe = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((v) => `${v.id}(${v.nodes.length})`));
      const tree = await page.locator(".sign-in-brand").ariaSnapshot().catch((e) => `ERR ${e.message}`);
      const stops = [];
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press("Tab");
        stops.push(await page.evaluate(() => { const a = document.activeElement; if (!a) return ""; if (a.closest(".sign-in-brand")) return "STAGE";
          const r = a.getBoundingClientRect(); return `${a.tagName}:${(a.getAttribute("aria-label") ?? a.textContent ?? a.value ?? "").trim().slice(0, 22)}@${Math.round(r.x)}`; }));
      }
      const h1 = await page.locator("h1").count();
      const landmarks = await page.evaluate(() => [...document.querySelectorAll("main, aside, section, nav, header, footer, [role]")].filter((e) => e.closest(".sign-in-brand")).length);
      note(`a11y ${portal} ${w}`, { axe, tree, h1, landmarksInStage: landmarks, stops });
      await ctx.close();
    }
  }
}

// 3 · RTL at 1024 and a zoom sweep (CSS px widths a desktop zoom produces)
if (which === "all" || which === "rtl") {
  for (const w of [1024, 1440]) {
    const [ctx, page] = await fresh({ viewport: { width: w, height: 900 } });
    await mock(page, "customer");
    await page.goto(BASE + "/ar/login");
    await ready(page);
    await page.waitForTimeout(1400);
    const r = await page.evaluate(() => {
      const b = document.querySelector(".sign-in-brand").getBoundingClientRect();
      const p = document.querySelector(".sign-in-panel").getBoundingClientRect();
      const svg = document.querySelector(".sign-in-brand svg");
      const cs = getComputedStyle(document.querySelector(".sign-in-brand"));
      return { dir: document.documentElement.dir, brandX: Math.round(b.x), brandW: Math.round(b.width), panelX: Math.round(p.x),
        seamBorderLeft: cs.borderLeftWidth, seamBorderRight: cs.borderRightWidth, svgDir: getComputedStyle(svg).direction, scrollW: document.documentElement.scrollWidth };
    });
    note(`rtl ${w}`, r);
    if (w === 1024) await page.screenshot({ path: `${OUT}customer-ar-1024.png` });
    await ctx.close();
  }
  for (const [w, label] of [[1280 / 1.25, "1280@125%"], [1440 / 1.25, "1440@125%"], [1440 / 1.5, "1440@150%"], [1920 / 1.5, "1920@150%"], [1920 / 2, "1920@200%"]]) {
    const [ctx, page] = await fresh({ viewport: { width: Math.round(w), height: 700 } });
    await mock(page, "admin");
    await page.goto(BASE + "/admin/login");
    await ready(page);
    const r = await page.evaluate(() => ({ stage: getComputedStyle(document.querySelector(".sign-in-brand")).display, mark: getComputedStyle(document.querySelector(".sign-in-mark")).display, scrollW: document.documentElement.scrollWidth, w: innerWidth }));
    note(`zoom ${label}`, r);
    await ctx.close();
  }
}

// 4 · Motion edge cases: slow session (> 4 s failsafe), Animated scenes Off, reduced motion pop-in timing
if (which === "all" || which === "motion") {
  {
    const [ctx, page] = await fresh({ viewport: { width: 1440, height: 900 } });
    await mock(page, "customer", 5500);
    await page.goto(BASE + "/login");
    const samples = [];
    const t0 = Date.now();
    for (let i = 0; i < 40; i++) {
      samples.push(await page.evaluate(() => {
        const st = document.querySelector(".sign-in-brand");
        const svg = st?.querySelector("svg"); const p = st?.querySelector(".brand-p");
        return st ? `${st.getAttribute("data-brand")}/svg${Number(getComputedStyle(svg).opacity).toFixed(2)}/p${Number(getComputedStyle(p).opacity).toFixed(2)}` : "none";
      }).then((v) => `${Date.now() - t0}ms ${v}`));
      await page.waitForTimeout(200);
    }
    note("slow session 5.5 s", samples.filter((s, i, a) => i === 0 || s.split(" ")[1] !== a[i - 1].split(" ")[1]));
    await ctx.close();
  }
  {
    const [ctx, page] = await fresh({ viewport: { width: 1440, height: 900 } });
    await mock(page, "customer");
    await page.addInitScript(() => localStorage.setItem("playora.scenes", "off"));
    await page.goto(BASE + "/login");
    await ready(page);
    const r = await page.evaluate(() => ({ brand: document.querySelector(".sign-in-brand").getAttribute("data-brand"),
      anims: [...document.querySelectorAll(".sign-in-brand path")].flatMap((p) => p.getAnimations()).length }));
    note("customer scenes=off", r);
    await ctx.close();
  }
  {
    const [ctx, page] = await fresh({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await mock(page, "admin", 1500);
    await page.goto(BASE + "/admin/login");
    await page.waitForTimeout(500);
    const during = await page.evaluate(() => ({ brand: document.querySelector(".sign-in-brand")?.getAttribute("data-brand"), svgOpacity: getComputedStyle(document.querySelector(".sign-in-brand svg")).opacity, loader: !!document.querySelector("[role=status], .loading, [aria-busy=true]") }));
    await ready(page);
    const after = await page.evaluate(() => ({ brand: document.querySelector(".sign-in-brand").getAttribute("data-brand"), svgOpacity: getComputedStyle(document.querySelector(".sign-in-brand svg")).opacity,
      anims: [...document.querySelectorAll(".sign-in-brand path, .sign-in-brand svg")].flatMap((p) => p.getAnimations()).length }));
    note("reduced motion, loader 1.5 s", { during, after });
    await ctx.close();
  }
}

writeFileSync(`${OUT}log-${which}.json`, JSON.stringify(log, null, 1));
await browser.close();
