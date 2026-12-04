// Scene measurements (threejs-experience-spec §15.2–§15.3). Drives a running
// production server (server.mjs, real headers) in headless Chromium with the
// real GPU. Reports transfer per timestamp window (initial load, automatic
// deferred, user interaction, scroll-triggered) cold and warm, main-thread
// busy time vs. elapsed wall time per phase (CDP Performance metrics),
// LCP/CLS/INP, host startup and frame timings. Desktop numbers are "desktop reference, localhost"; the phone
// profile is emulation (4× CPU, Slow 4G), never a physical-device result.
//
// Usage: node scripts/measure-scenes.mjs http://127.0.0.1:5211 [--preview]
//        [--routes=home,hub] [--profiles=desktop,retina,tablet1024,phone]
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const origin = process.argv[2] ?? "http://127.0.0.1:5211";
const preview = process.argv.includes("--preview");
const only = process.argv
  .find((arg) => arg.startsWith("--routes="))
  ?.slice(9)
  .split(",");
const routes = [
  ["home", "/"],
  ["hub", "/games/mobile-legends"],
  ["boosting", "/games/mobile-legends/boosting"],
  ["configurator", "/games/mobile-legends/boosting/custom"],
  ["terms (no stage)", "/terms"],
].filter(([name]) => !only || only.includes(name));

const profiles = {
  desktop: {
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    cpu: 1,
    network: null,
  },
  // Retina desktop (device pixel ratio 2): the story loads its 2560 w
  // cuts here (owner decision of 14 November 2026).
  retina: {
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    cpu: 1,
    network: null,
  },
  // 1024 × 768 (implementation-plan §4 note 2): the range P-1 changes most.
  // Added for the 427ba50f baseline; the Full tier starts at 1024.
  tablet1024: {
    viewport: { width: 1024, height: 768 },
    deviceScaleFactor: 1,
    cpu: 1,
    network: null,
  },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    cpu: 4,
    // DevTools "Slow 4G".
    network: {
      offline: false,
      latency: 562.5,
      downloadThroughput: ((1.6 * 1024 * 1024) / 8) * 0.9,
      uploadThroughput: ((750 * 1024) / 8) * 0.9,
    },
  },
};

const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});

const observe = () => {
  window.__metrics = { lcp: 0, cls: 0, inp: 0, loaf: [] };
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      window.__metrics.lcp = entry.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      if (!entry.hadRecentInput) window.__metrics.cls += entry.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries())
      window.__metrics.inp = Math.max(window.__metrics.inp, entry.duration);
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        window.__metrics.loaf.push(Math.round(entry.duration));
    }).observe({ type: "long-animation-frame", buffered: true });
  } catch {
    /* unsupported */
  }
  performance.setResourceTimingBufferSize(5000);
};

// Every chunk the scenes load (three's two chunks, the host, the scenes and
// the world family) plus their pictures, layers, posters and depth maps.
const sceneFile =
  /\/(three\.(module|core)|host|scene-[a-z]+|rig|objects|climb|climb-path|motion|assets|diorama|effects|backdrop|painted-route|materials|geometry|stage)-[^/]*\.js$|\/artwork\/scenes\/|world-depth|mlbb-depth|service-scenes/;

async function measurePhoneGoals(page) {
  const ladder = page.locator(".rank-ladder").filter({
    has: page.locator('.rank-ladder-row[data-side="goal"]'),
  });
  const current = ladder.locator('.rank-ladder-row[data-side="current"]');
  const goal = ladder.locator('.rank-ladder-row[data-side="goal"]');
  const value = goal.locator(".rank-ladder-row-value");

  await current.tap();
  const currentSheet = page.getByRole("dialog", { name: "Your current rank" });
  await currentSheet.locator("label:has(input:enabled)").first().tap();
  const stars = page.getByRole("spinbutton", { name: /^Current stars/ });
  if ((await stars.isVisible()) && (await stars.inputValue()) === "")
    await page.getByRole("button", { name: /^Increase current stars/i }).tap();

  const sheet = page.getByRole("dialog", { name: "Your goal rank" });
  const selections = [];
  for (let i = 0; i < 20; i += 1) {
    const before = await value.innerText();
    await goal.tap();
    const choices = await sheet.locator("input:enabled").evaluateAll((radios) =>
      radios.map((radio) => ({
        name: radio.getAttribute("aria-label"),
        checked: radio.checked,
      })),
    );
    assert.ok(
      choices.length >= 2,
      "The phone goal sheet needs two enabled ranks",
    );
    const selected = choices.findIndex((choice) => choice.checked);
    const next = choices[(selected + 1) % choices.length];
    // The emblem overlays the radio. Its enclosing label is the touch target.
    await sheet
      .locator("label")
      .filter({
        has: page.getByRole("radio", { name: next.name, exact: true }),
      })
      .tap();
    await sheet.waitFor({ state: "hidden" });
    const after = await value.innerText();
    const endpoint = ladder.locator(
      '.rank-ladder-stop:is([data-end="goal"], [data-end="both"])',
    );
    assert.notEqual(after, before, "The phone To row must show the new rank");
    assert.equal(await endpoint.getAttribute("aria-label"), next.name);
    assert.equal(await ladder.getAttribute("data-ladder-state"), "valid");
    selections.push(after);
    await page.waitForTimeout(150);
  }
  return selections;
}

async function run(profileName, route, warm) {
  const profile = profiles[profileName];
  const context = await browser.newContext({
    viewport: profile.viewport,
    deviceScaleFactor: profile.deviceScaleFactor,
    isMobile: profile.isMobile ?? false,
    hasTouch: profile.hasTouch ?? false,
  });
  await context.addInitScript(observe);
  if (preview)
    await context.addInitScript(() => {
      sessionStorage.setItem("playora.preview-3d", "1");
    });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (profile.cpu > 1)
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
  if (profile.network) {
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", profile.network);
  }
  const url = origin + route + (preview ? "?3d=preview" : "");
  if (warm) {
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(6000);
  }
  // Main-thread work vs. elapsed time per phase: CDP Performance metrics
  // (TaskDuration = busy main thread; Script/Layout/RecalcStyle split it).
  await cdp.send("Performance.enable", { timeDomain: "timeTicks" });
  const busy = async () => {
    const { metrics } = await cdp.send("Performance.getMetrics");
    const read = (name) =>
      (metrics.find((metric) => metric.name === name)?.value ?? 0) * 1000;
    return {
      task: read("TaskDuration"),
      script: read("ScriptDuration"),
      layout: read("LayoutDuration") + read("RecalcStyleDuration"),
      wall: Date.now(),
    };
  };
  const startBusy = await busy();
  await page.goto(url, { waitUntil: "load" });
  const loadBusy = await busy();
  const loadEnd = await page.evaluate(
    () => performance.timing.loadEventEnd - performance.timing.navigationStart,
  );
  await page.waitForTimeout(8000);
  const autoBusy = await busy();
  const autoEnd = await page.evaluate(() => performance.now());
  const auto = await page.evaluate(() => ({
    entries: performance.getEntriesByType("resource").map((entry) => ({
      name: entry.name,
      start: entry.startTime,
      transfer: entry.transferSize,
      decoded: entry.decodedBodySize,
    })),
    nav: performance.getEntriesByType("navigation")[0]?.transferSize ?? 0,
    scenes: window.__playoraScenes
      ? {
          tier: window.__playoraScenes.tier,
          live: window.__playoraScenes.live,
          startup: window.__playoraScenes.startup,
          downgrades: window.__playoraScenes.downgrades,
        }
      : null,
  }));
  // Stage-related input (INP, §15.1): service-row hovers on the hero, then
  // 20 scripted Climb selection changes.
  let interactions = 0;
  let phoneGoalSelections;
  if (route === "/") {
    for (const row of await page.locator(".home-service").all()) {
      await row.hover().catch(() => undefined);
      await page.waitForTimeout(250);
      interactions += 1;
    }
    // Keyboard changes produce Event Timing entries (selectOption does not).
    const target = page.locator(".story-climb-controls select").nth(1);
    if (await target.count()) {
      await target.scrollIntoViewIfNeeded();
      await target.focus();
      for (let i = 0; i < 20; i += 1) {
        await page.keyboard.press(i % 6 < 3 ? "ArrowDown" : "ArrowUp");
        await page.waitForTimeout(150);
        interactions += 1;
      }
      await page.evaluate(() => scrollTo(0, 0));
    }
  }
  if (route.endsWith("/boosting/custom") && profileName === "phone") {
    phoneGoalSelections = await measurePhoneGoals(page);
    interactions = phoneGoalSelections.length;
  } else if (route.endsWith("/boosting/custom")) {
    // BT-03: the Rank Ladder replaced the rank cards. The same 20 goal
    // selections, on the ladder's enabled goal stops.
    const goal = page.locator('.rank-ladder-mode input[value="goal"]');
    if (await goal.count()) await goal.check().catch(() => undefined);
    const cards = page.locator(
      ".rank-ladder-track .rank-ladder-stop:not([aria-disabled])",
    );
    const count = await cards.count();
    for (let i = 0; i < 20 && count > 1; i += 1) {
      await cards
        .nth(i % count)
        .click()
        .catch(() => undefined);
      await page.waitForTimeout(150);
      interactions += 1;
    }
  }
  const interactionBusy = await busy();
  const interactionEnd = await page.evaluate(() => performance.now());
  // Full-scroll session: scroll the page in steps (a scripted continuous scroll).
  // Frames of the scripted selection changes, then a clean scroll sample.
  const interactionFrames = await page.evaluate(() => {
    const frames = window.__playoraScenes?.frames ?? [];
    const copy = [...frames];
    frames.length = 0;
    return copy;
  });
  const scrollStart = Date.now();
  await page.evaluate(async () => {
    const end = document.documentElement.scrollHeight - innerHeight;
    const started = performance.now();
    await new Promise((resolve) => {
      const step = () => {
        const t = Math.min(1, (performance.now() - started) / 10000);
        scrollTo(0, end * t);
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  });
  void scrollStart;
  await page.waitForTimeout(2500);
  const scrollBusy = await busy();
  const after = await page.evaluate(() => ({
    entries: performance.getEntriesByType("resource").map((entry) => ({
      name: entry.name,
      start: entry.startTime,
      transfer: entry.transferSize,
      decoded: entry.decodedBodySize,
    })),
    metrics: window.__metrics,
    frames: window.__playoraScenes?.frames ?? [],
    canvases: document.querySelectorAll("canvas").length,
  }));
  await context.close();
  const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
  // Transfer by timestamp window (resource startTime, page clock): initial
  // (before load), automatic deferred (after load, no input), user
  // interaction (hovers, selections) and scroll-triggered.
  const initial = after.entries.filter((entry) => entry.start <= loadEnd);
  const deferred = after.entries.filter(
    (entry) => entry.start > loadEnd && entry.start <= autoEnd,
  );
  const interacted = after.entries.filter(
    (entry) => entry.start > autoEnd && entry.start <= interactionEnd,
  );
  const scrolled = after.entries.filter(
    (entry) => entry.start > interactionEnd,
  );
  const phase = (from, to) => ({
    wallMs: Math.round(to.wall - from.wall),
    mainThreadBusyMs: Math.round(to.task - from.task),
    scriptMs: Math.round(to.script - from.script),
    styleLayoutMs: Math.round(to.layout - from.layout),
  });
  const sceneBytes = after.entries.filter((entry) =>
    sceneFile.test(entry.name),
  );
  const pct = (values, p) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted.length
      ? Number(
          sorted[
            Math.min(sorted.length - 1, Math.floor(sorted.length * p))
          ].toFixed(2),
        )
      : null;
  };
  return {
    profile: profileName,
    route,
    cache: warm ? "warm" : "cold",
    initialTransfer: sum(initial, "transfer") + auto.nav,
    automaticDeferredTransfer: sum(deferred, "transfer"),
    interactionTransfer: sum(interacted, "transfer"),
    scrollTriggeredTransfer: sum(scrolled, "transfer"),
    windowFiles: {
      deferred: deferred.map(
        (entry) => `${entry.name.split("/").pop()} ${entry.transfer}`,
      ),
      interaction: interacted.map(
        (entry) => `${entry.name.split("/").pop()} ${entry.transfer}`,
      ),
      scroll: scrolled.map(
        (entry) => `${entry.name.split("/").pop()} ${entry.transfer}`,
      ),
    },
    // Elapsed waiting vs. actual main-thread work, per phase.
    mainThread: {
      load: phase(startBusy, loadBusy),
      automatic: phase(loadBusy, autoBusy),
      interaction: phase(autoBusy, interactionBusy),
      scroll: phase(interactionBusy, scrollBusy),
    },
    fullScrollTransfer: sum(after.entries, "transfer") + auto.nav,
    sceneTransfer: sum(sceneBytes, "transfer"),
    sceneDecoded: sum(sceneBytes, "decoded"),
    sceneFiles: sceneBytes.map(
      (entry) => `${entry.name.split("/").pop()} ${entry.transfer}`,
    ),
    lcp: Math.round(after.metrics.lcp),
    cls: Number(after.metrics.cls.toFixed(3)),
    maxEvent: after.metrics.inp,
    interactions,
    phoneGoalSelections,
    longAnimationFrames: after.metrics.loaf.filter((duration) => duration > 100)
      .length,
    scenes: auto.scenes,
    interactionFrames: interactionFrames.length
      ? {
          count: interactionFrames.length,
          cpuP95: pct(
            interactionFrames.map((f) => f.cpu),
            0.95,
          ),
          gpuP95: pct(
            interactionFrames.filter((f) => f.gpu !== null).map((f) => f.gpu),
            0.95,
          ),
          rafP95: pct(interactionFrames.map((f) => f.raf).slice(1), 0.95),
        }
      : null,
    frames: after.frames.length
      ? {
          count: after.frames.length,
          cpuP95: pct(
            after.frames.map((f) => f.cpu),
            0.95,
          ),
          gpuP95: pct(
            after.frames.filter((f) => f.gpu !== null).map((f) => f.gpu),
            0.95,
          ),
          rafP95: pct(after.frames.map((f) => f.raf).slice(1), 0.95),
        }
      : null,
    canvases: after.canvases,
  };
}

const results = [];
const profileFilter = process.argv
  .find((arg) => arg.startsWith("--profiles="))
  ?.slice(11)
  .split(",");
for (const profile of ["desktop", "retina", "tablet1024", "phone"].filter(
  (name) => !profileFilter || profileFilter.includes(name),
))
  for (const [, route] of routes)
    for (const warm of [false, true]) {
      const result = await run(profile, route, warm);
      results.push(result);
      console.error(`${profile} ${route} ${warm ? "warm" : "cold"} done`);
    }
await browser.close();
console.log(JSON.stringify(results, null, 2));
