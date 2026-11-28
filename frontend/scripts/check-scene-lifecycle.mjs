// Scene lifecycle browser check (threejs-experience-spec §14.4, §15.5),
// retargeted under owner approval OA-1 (b), 15 November 2026: the routes
// that keep a 3D slot come from STAGE_ROUTES below, the one list this
// check reads. Repeated in-app navigation (real link clicks) between stage
// and no-stage routes leaves at most one canvas, releases every WebGL
// context after the keep-alive, does not grow renderer.info
// geometries/textures/programs across cycles, and every route without a
// stage requests no scene chunk, cold and during navigation. With an empty
// list ("no 3D anywhere") no route requests scene code or shows a canvas.
// Runs against a production build (memory comes from
// window.__playoraMedallions).
//
// BT-10b step 2 (owner OA-2, 20 November 2026: "Ship 3D coins."): the stage
// routes are the medallion routes. There the only canvases are the endpoint
// medallions (canvas.rank-medallion inside a displayed endpoint box, at most
// two), both endpoints draw on the Full tier, and at most one WebGL context
// is live; every other route requests no scene code and shows no canvas.
// With `--admin=<origin>` and `--booster=<origin>` it also visits the staff
// apps, which may show no canvas and request no scene code at all.
//
// The order hops need the review fixture's sign-in shortcut
// (/api/v1/__review/signin), so the origin must serve a fixture API.
//
// Usage: node scripts/check-scene-lifecycle.mjs http://127.0.0.1:5211
//   [--admin=http://127.0.0.1:5212] [--booster=http://127.0.0.1:5213]
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const option = (name) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const origin =
  args.find((arg) => !arg.startsWith("--")) ?? "http://127.0.0.1:5211";
// The routes that keep a 3D slot (implementation-plan §4 note 3):
//   BT-05 (home story removed): the hub and the boosting list;
//   BT-06 onwards: none, the "no 3D anywhere" mode;
//   BT-10b, the owner approved the medallions (OA-2): the medallion routes,
//   the home hero, the configurator and the package page.
const configurator = "/games/mobile-legends/boosting/custom";
const STAGE_ROUTES = [
  "/",
  configurator,
  "/games/mobile-legends/packages/epic_to_legend",
];
/**
 * Brings a stage route to its two endpoints: the home hero and the package
 * page show a climb at once; the configurator starts empty, so the climb
 * the hero presets (Epic → Legend) is chosen on its ladder.
 */
async function showClimb(page, path) {
  if (path !== configurator) return;
  const ladder = page.locator(".rank-ladder").first();
  await ladder.waitFor({ state: "visible", timeout: 15_000 });
  const stop = (name) =>
    ladder
      .locator(".rank-ladder-name", { hasText: new RegExp(`^${name}$`) })
      .locator("xpath=..");
  await stop("Epic").click();
  await page.getByRole("radio", { name: "Goal", exact: true }).click();
  await stop("Legend").click();
}
/**
 * The canvases on the page: medallion canvases in displayed endpoint boxes
 * (`endpoint`), how many endpoints have drawn (`ready`), and any other
 * canvas (`other`).
 */
function canvasState(page) {
  return page.evaluate(() => {
    const all = [...document.querySelectorAll("canvas")];
    const endpoint = all.filter((canvas) => {
      const box = canvas.parentElement;
      const rect = box?.getBoundingClientRect();
      return (
        canvas.matches("canvas.rank-medallion") &&
        // The slot's box contract: the box holds the 2D emblem it replaces.
        !!box?.querySelector(":scope > .rank-goal-emblem") &&
        !!rect &&
        rect.width > 0 &&
        rect.height > 0
      );
    }).length;
    return {
      total: all.length,
      endpoint,
      other: all.length - endpoint,
      ready: document.querySelectorAll('[data-medallion="ready"]').length,
    };
  });
}
/** A medallion route's canvases break the rule: the reason, or null. */
function medallionRule(state) {
  if (state.other) return `${state.other} canvases outside the endpoints`;
  if (state.endpoint > 2) return `${state.endpoint} endpoint canvases`;
  return null;
}
// BT-08 adds the customer order record, the last surface that had a scene
// (the confirmation moment region): the account, the orders list, a paid
// boost's Progress and Payment sections, and a completed boost's Progress
// section and Overview. Each order card links to its record's section, so
// the hops follow the card, then a section tab. They need a customer
// sign-in, so the fixture's review shortcut signs in as Maya first (the
// fixture's fixed order ids).
const orderHops = [
  "/account",
  "/orders",
  "/orders/a211eed5-0de7-4000-8000-000000000005/progress",
  "/orders/a211eed5-0de7-4000-8000-000000000005/payment",
  "/orders",
  "/orders/f188c5f3-0de7-4000-8000-000000000007/progress",
  "/orders/f188c5f3-0de7-4000-8000-000000000007",
];
const signedIn = new Set(orderHops);
/** Signs `page`'s context in as the fixture's rich customer. */
async function signIn(page) {
  await page.goto(`${origin}/api/v1/__review/signin?as=maya`, {
    waitUntil: "load",
  });
}
// BT-07 adds the package page and a shop item, the last two pages that had a
// stage (the fixed-ascent package scene and the diamond item scene), and the
// shop list that links to the item. Each hop is reached by clicking a visible
// link on the previous one; the fixture's package key and item id are fixed.
const hops = [
  "/games",
  "/games/mobile-legends",
  "/games/mobile-legends/boosting",
  "/games/mobile-legends/packages/epic_to_legend",
  // BT-10b: the configurator, reached from the package page's custom link.
  configurator,
  "/games/mobile-legends/shop",
  "/games/mobile-legends/shop/00000000-0000-4000-8000-000000000100",
  "/terms",
  ...orderHops,
  "/",
];
// A scene chunk by name (the scene module families and the Stage plumbing
// that loads them; the 8-character content hash anchors the name so 2D
// modules such as climb-path or rank-stage do not match), or any script
// carrying three's renderer or a dynamic import of the scene host. BT-08:
// no bare "portal" name. The portal scene's chunk is scene-portal, and
// portal-<hash> is the account route (routes/portal.tsx), first visited by
// the order hops; it is still read for the content markers like every
// other script.
const sceneChunk =
  /\/(three\.(?:module|core)|host|scene-[a-z]+|rig|climb|objects|motion|stage|ascent-stage|moment-wiring)-[A-Za-z0-9_-]{8}\.js(?:$|\?)/;
const sceneMarker = "WebGLRenderer";
const hostImport = /import\(\s*["'][^"']*\/host[-.]/;
/** A medallion chunk, allowed on the medallion routes only. */
const medallionChunk = /^medallion-[A-Za-z0-9_-]{8}\.js/;
/** Records scene requests (by name or by content) on `page` into `into`. */
function watchScene(page, into) {
  page.on("response", async (response) => {
    const url = response.url();
    const name = url.split("/").pop();
    if (sceneChunk.test(url)) {
      into.push(name);
      return;
    }
    if (
      !/\.js(?:$|\?)/.test(url) ||
      new URL(url).origin !== new URL(origin).origin
    )
      return;
    const body = await response.text().catch(() => "");
    if (body.includes(sceneMarker))
      into.push(`${name} (contains ${sceneMarker})`);
    else if (hostImport.test(body))
      into.push(`${name} (imports the scene host)`);
  });
}
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const failures = [];
try {
  // 1. Every route without a stage requests no scene code and shows no
  // canvas, cold (one fresh context per route). A medallion route requests
  // only the medallion chunks, and on the Full tier (this desktop at the
  // default 1280 × 720) both endpoints draw and no other canvas appears.
  for (const path of new Set(hops)) {
    const stage = STAGE_ROUTES.includes(path);
    const context = await browser.newContext();
    await context.addInitScript(() => {
      sessionStorage.setItem("playora.preview-3d", "1");
    });
    const page = await context.newPage();
    const requested = [];
    if (signedIn.has(path)) await signIn(page);
    watchScene(page, requested);
    await page.goto(`${origin}${path}`, { waitUntil: "load" });
    if (stage) {
      await showClimb(page, path);
      const drawn = await page
        .waitForFunction(
          () =>
            document.querySelectorAll('[data-medallion="ready"]').length >= 2,
          undefined,
          { timeout: 20_000 },
        )
        .then(
          () => true,
          () => false,
        );
      const state = await canvasState(page);
      const broken = medallionRule(state);
      if (broken) failures.push(`${path}: ${broken}, cold`);
      if (!drawn)
        failures.push(
          `${path}: the endpoint medallions did not draw, cold (${JSON.stringify(state)})`,
        );
      const others = requested.filter((name) => !medallionChunk.test(name));
      if (others.length)
        failures.push(`${path} requested scene chunks: ${others.join(", ")}`);
      console.log(
        `${path}: medallion route, ${state.endpoint} endpoint canvases, ${state.ready} drawn`,
      );
    } else {
      await page.waitForTimeout(5000);
      const canvases = await page.evaluate(
        () => document.querySelectorAll("canvas").length,
      );
      if (requested.length)
        failures.push(
          `${path} requested scene chunks: ${requested.join(", ")}`,
        );
      else console.log(`${path}: no scene chunk requested`);
      if (canvases) failures.push(`${path}: ${canvases} canvases, cold`);
    }
    await context.close();
  }
  // 2. Repeated in-app navigation by clicking real links (no history API
  // shortcuts): each hop waits for the route's URL and h1. Evidence beyond
  // canvas counts: WebGL contexts created vs. released (getContext and
  // WEBGL_lose_context are wrapped), and the host's renderer.info memory
  // (window.__playoraScenes.memory) per stage route per
  // round, which must not grow across cycles.
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await context.addInitScript(() => {
      sessionStorage.setItem("playora.preview-3d", "1");
      const counts = { created: 0, lost: 0 };
      window.__webgl = counts;
      const seen = new WeakSet();
      const released = new WeakSet();
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        const result = original.call(this, type, options);
        if (result && /webgl/.test(type) && !seen.has(result)) {
          seen.add(result);
          counts.created += 1;
          this.addEventListener("webglcontextlost", () => {
            if (!released.has(result)) {
              released.add(result);
              counts.lost += 1;
            }
          });
        }
        return result;
      };
      for (const Context of [
        window.WebGLRenderingContext,
        window.WebGL2RenderingContext,
      ]) {
        if (!Context) continue;
        const getExtension = Context.prototype.getExtension;
        Context.prototype.getExtension = function (name) {
          const extension = getExtension.call(this, name);
          if (
            name === "WEBGL_lose_context" &&
            extension &&
            !extension.__wrapped
          ) {
            const lose = extension.loseContext.bind(extension);
            const release = (gl) => {
              if (!released.has(gl)) {
                released.add(gl);
                counts.lost += 1;
              }
              lose();
            };
            extension.loseContext = release.bind(null, this);
            extension.__wrapped = true;
          }
          return extension;
        };
      }
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // No scene code may load at any point, except the medallion chunks
    // (requested by a medallion route).
    const navigationScene = [];
    // Signed in for the whole navigation, so the order hops are reachable.
    await signIn(page);
    watchScene(page, navigationScene);
    await page.goto(`${origin}/`, { waitUntil: "load" });
    await page.waitForSelector("h1");

    /** Clicks a visible in-app link to `path` and waits for the route. */
    async function follow(path) {
      const found = await page.evaluate((path) => {
        document
          .querySelectorAll("[data-lifecycle-target]")
          .forEach((node) => node.removeAttribute("data-lifecycle-target"));
        const link = [...document.querySelectorAll("a[href]")].find(
          (anchor) => {
            const url = new URL(anchor.href, location.href);
            const box = anchor.getBoundingClientRect();
            return (
              url.origin === location.origin &&
              url.pathname === path &&
              box.width > 0 &&
              box.height > 0 &&
              getComputedStyle(anchor).visibility !== "hidden"
            );
          },
        );
        link?.setAttribute("data-lifecycle-target", "");
        return !!link;
      }, path);
      if (!found) {
        failures.push(
          `no visible link to ${path} on ${new URL(page.url()).pathname}`,
        );
        return false;
      }
      await page.locator("[data-lifecycle-target]").first().click();
      await page.waitForURL((url) => url.pathname === path, {
        timeout: 15_000,
      });
      await page.locator("main h1").first().waitFor({ timeout: 15_000 });
      return true;
    }

    const stageRoutes = new Set(STAGE_ROUTES);
    const memory = {};
    const rounds = 3;
    for (let round = 0; round < rounds; round += 1)
      for (const path of hops) {
        if (!(await follow(path))) continue;
        if (stageRoutes.has(path)) {
          await showClimb(page, path);
          const ready = await page
            .waitForFunction(
              () =>
                document.querySelectorAll('[data-medallion="ready"]').length >=
                2,
              undefined,
              { timeout: 20_000 },
            )
            .then(
              () => true,
              () => false,
            );
          await page.waitForTimeout(800);
          const sample = await page.evaluate(() =>
            window.__playoraMedallions?.memory
              ? window.__playoraMedallions.memory()
              : null,
          );
          (memory[path] ??= []).push({ round, ready, ...(sample ?? {}) });
          if (!ready)
            failures.push(
              `${path}: the endpoint medallions did not draw, round ${round + 1}`,
            );
          if (!sample) failures.push(`${path}: no medallion renderer.info`);
        } else await page.waitForTimeout(800);
        const state = await canvasState(page);
        const live = await page.evaluate(
          () => window.__webgl.created - window.__webgl.lost,
        );
        // At most one renderer: one live WebGL context, shared by both
        // endpoints.
        if (live > 1)
          failures.push(
            `${path}: ${live} live WebGL contexts, round ${round + 1}`,
          );
        if (stageRoutes.has(path)) {
          const broken = medallionRule(state);
          if (broken) failures.push(`${path}: ${broken}, round ${round + 1}`);
        } else if (state.total)
          // The medallions release at once when their endpoints unmount:
          // no canvas may remain on a route without them.
          failures.push(`${path}: ${state.total} canvases, round ${round + 1}`);
      }
    for (const [path, samples] of Object.entries(memory)) {
      const first = samples.find((sample) => sample.round === 0);
      const warm = samples.find((sample) => sample.round === 1);
      const last = samples.find((sample) => sample.round === rounds - 1);
      console.log(`${path} memory by round: ${JSON.stringify(samples)}`);
      if (!first || !warm || !last) continue;
      // The scenes' own resources (the host cache) must be identical every
      // round: nothing a scene acquired survives its disposal.
      const held = (sample) => JSON.stringify([...(sample.held ?? [])].sort());
      if (held(last) !== held(first))
        failures.push(
          `${path}: held resources changed across cycles (${held(first)} → ${held(last)})`,
        );
      // Renderer counts are compared from the second round on. three keeps
      // one renderer-lifetime texture, the 16 × 16 DFG lookup table, from the
      // first physically based material it draws (getDFGLUT); a route
      // visited before any such scene (the hub's shader-only plate) counts
      // it from round 1. Any growth after that is a leak.
      for (const key of ["geometries", "textures", "programs"]) {
        if ((last[key] ?? 0) > (warm[key] ?? 0))
          failures.push(
            `${path}: ${key} grew across cycles (${warm[key]} → ${last[key]})`,
          );
        if (key === "textures" && (warm[key] ?? 0) > (first[key] ?? 0) + 1)
          failures.push(
            `${path}: textures grew by more than the DFG table (${first[key]} → ${warm[key]})`,
          );
        if (key !== "textures" && (warm[key] ?? 0) > (first[key] ?? 0))
          failures.push(
            `${path}: ${key} grew across cycles (${first[key]} → ${warm[key]})`,
          );
      }
    }
    // After the 10 s keep-alive on a no-stage route, the renderer is gone.
    await follow("/terms");
    await page.waitForTimeout(12_000);
    const state = await page.evaluate(() => ({
      canvases: document.querySelectorAll("canvas").length,
      created: window.__webgl.created,
      lost: window.__webgl.lost,
      host: window.__playoraMedallions?.memory
        ? window.__playoraMedallions.memory()
        : null,
      path: location.pathname,
    }));
    console.log(`after keep-alive: ${JSON.stringify(state)}`);
    if (state.canvases !== 0)
      failures.push(`canvas left on ${state.path} after keep-alive`);
    // With no stage route, no hop may create a WebGL context at all.
    if (!STAGE_ROUTES.length && state.created !== 0)
      failures.push(
        `WebGL contexts created with no stage route: ${state.created}`,
      );
    if (state.created - state.lost !== 0)
      failures.push(
        `live WebGL contexts after keep-alive: ${state.created - state.lost} (created ${state.created}, released ${state.lost})`,
      );
    if (state.host && !state.host.disposed)
      failures.push("host not disposed after keep-alive");
    const otherScene = navigationScene.filter(
      (name) => !medallionChunk.test(name),
    );
    if (otherScene.length)
      failures.push(
        `scene code requested during navigation: ${otherScene.join(", ")}`,
      );
    else if (!STAGE_ROUTES.length)
      console.log(`no 3D anywhere: no scene chunk across ${rounds} rounds`);
    else
      console.log(
        `only medallion chunks across ${rounds} rounds: ${[...new Set(navigationScene)].join(", ") || "none"}`,
      );
    if (errors.length) failures.push(`page errors: ${errors.join(" | ")}`);
    await context.close();
  }
  // 3. The staff apps (BT-10b: no medallions there; null context): no
  // canvas and no scene code on any page, including pages with a ladder.
  for (const [app, staffOrigin, as, paths] of [
    [
      "admin",
      option("admin"),
      "admin",
      [
        "/admin",
        "/admin/orders",
        "/admin/orders/f188c5f3-0de7-4000-8000-000000000007",
        "/admin/catalog",
      ],
    ],
    ["booster", option("booster"), "booster", ["/booster", "/booster/orders"]],
  ]) {
    if (!staffOrigin) {
      console.log(`${app}: not checked (no --${app}=<origin>)`);
      continue;
    }
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await page.goto(`${staffOrigin}/api/v1/__review/signin?as=${as}`, {
      waitUntil: "load",
    });
    const requested = [];
    page.on("response", async (response) => {
      const url = response.url();
      if (!/\.js(?:$|\?)/.test(url)) return;
      const body = await response.text().catch(() => "");
      if (sceneChunk.test(url) || body.includes(sceneMarker))
        requested.push(url.split("/").pop());
    });
    for (const path of paths) {
      await page.goto(`${staffOrigin}${path}`, { waitUntil: "load" });
      await page.waitForTimeout(3000);
      const canvases = await page.evaluate(
        () => document.querySelectorAll("canvas").length,
      );
      if (canvases) failures.push(`${app} ${path}: ${canvases} canvases`);
    }
    if (requested.length)
      failures.push(`${app} requested scene code: ${requested.join(", ")}`);
    else
      console.log(
        `${app}: no canvas and no scene code on ${paths.length} pages`,
      );
    await context.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Scene lifecycle: PASS");
