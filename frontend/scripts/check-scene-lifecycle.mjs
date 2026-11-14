// Scene lifecycle browser check (threejs-experience-spec §14.4, §15.5):
// repeated in-app navigation (real link clicks) between stage and no-stage
// routes leaves at most one canvas, releases every WebGL context after the
// keep-alive, does not grow renderer.info geometries/textures/programs
// across cycles, and routes without stages request no scene chunk. Runs
// against a VITE_3D_PREVIEW=1 build (memory comes from window.__playoraScenes).
//
// Usage: node scripts/check-scene-lifecycle.mjs http://127.0.0.1:5211
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://127.0.0.1:5211";
const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const failures = [];
try {
  // 1. A route without stages requests no scene code, cold.
  {
    const context = await browser.newContext();
    await context.addInitScript(() => {
      sessionStorage.setItem("playora.preview-3d", "1");
    });
    const page = await context.newPage();
    const requested = [];
    page.on("request", (request) => {
      if (
        /\/(three\.module|host|scene-[a-z]+|rig|climb|objects|motion)-/.test(
          request.url(),
        )
      )
        requested.push(request.url().split("/").pop());
    });
    await page.goto(`${origin}/terms?3d=preview`, { waitUntil: "load" });
    await page.waitForTimeout(5000);
    if (requested.length)
      failures.push(`/terms requested scene chunks: ${requested.join(", ")}`);
    else console.log("/terms: no scene chunk requested");
    await context.close();
  }
  // 2. Repeated in-app navigation by clicking real links (no history API
  // shortcuts): each hop waits for the route's URL and h1. Evidence beyond
  // canvas counts: WebGL contexts created vs. released (getContext and
  // WEBGL_lose_context are wrapped), and the host's renderer.info memory
  // (window.__playoraScenes.memory, preview builds) per stage route per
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
    await page.goto(`${origin}/?3d=preview`, { waitUntil: "load" });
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

    const stageRoutes = new Set([
      "/",
      "/games/mobile-legends",
      "/games/mobile-legends/boosting",
    ]);
    const hops = [
      "/games",
      "/games/mobile-legends",
      "/games/mobile-legends/boosting",
      "/terms",
      "/",
    ];
    const memory = {};
    const rounds = 3;
    for (let round = 0; round < rounds; round += 1)
      for (const path of hops) {
        if (!(await follow(path))) continue;
        if (stageRoutes.has(path)) {
          const ready = await page
            .waitForSelector(".stage[data-ready]", { timeout: 20_000 })
            .then(
              () => true,
              () => false,
            );
          await page.waitForTimeout(800);
          const sample = await page.evaluate(() =>
            window.__playoraScenes?.memory
              ? window.__playoraScenes.memory()
              : null,
          );
          (memory[path] ??= []).push({ round, ready, ...(sample ?? {}) });
          if (!sample)
            failures.push(`${path}: no renderer.info (not a preview build?)`);
        } else await page.waitForTimeout(800);
        const canvases = await page.evaluate(
          () => document.querySelectorAll("canvas").length,
        );
        if (canvases > 1) failures.push(`${path}: ${canvases} canvases`);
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
      host: window.__playoraScenes?.memory
        ? window.__playoraScenes.memory()
        : null,
      path: location.pathname,
    }));
    console.log(`after keep-alive: ${JSON.stringify(state)}`);
    if (state.canvases !== 0)
      failures.push(`canvas left on ${state.path} after keep-alive`);
    if (state.created - state.lost !== 0)
      failures.push(
        `live WebGL contexts after keep-alive: ${state.created - state.lost} (created ${state.created}, released ${state.lost})`,
      );
    if (state.host && !state.host.disposed)
      failures.push("host not disposed after keep-alive");
    if (errors.length) failures.push(`page errors: ${errors.join(" | ")}`);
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
