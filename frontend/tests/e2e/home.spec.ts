import { expect, test, type Page, type Request } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fixture } from "./identity-fixtures";
import { listingSchema } from "../../app/catalog/model";
import { activeServices } from "../../app/catalog/game-state";
import { serviceHref } from "../../app/experience/navigation";

/** The lead game (P-1): the one the hero's service links name. */
async function leadGame(page: Page) {
  const label =
    (await page.locator("nav.home-hero-links").getAttribute("aria-label")) ??
    "";
  const name = label.replace(/ services$/, "");
  const listing = listingSchema.parse(
    await (await page.request.get("/api/v1/catalog/games")).json(),
  );
  const game = listing.games.find((item) => item.name === name);
  if (!game) throw new Error(`The catalog has no game named ${name}`);
  return game;
}

// Installed before navigation; captures cumulative response sizes without changing requests.
function installHomeTransferMeasurement() {
  performance.setResourceTimingBufferSize(10_000);
  let bufferFull = false;
  performance.addEventListener("resourcetimingbufferfull", () => {
    bufferFull = true;
  });
  const capture = (
    scope: "existing_budget_checkpoint" | "full_scroll_default_homepage",
  ) => {
    const navigations = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    const entries = (
      performance.getEntriesByType("resource") as PerformanceResourceTiming[]
    ).map((entry) => ({
      path: new URL(entry.name).pathname,
      initiator_type: entry.initiatorType,
      cross_origin_http:
        /^https?:/.test(entry.name) &&
        new URL(entry.name).origin !== location.origin,
      encoded_body_bytes: entry.encodedBodySize,
      decoded_body_bytes: entry.decodedBodySize,
      browser_transfer_bytes: entry.transferSize,
    }));
    const navigation = {
      encoded_body_bytes: navigations[0]?.encodedBodySize ?? 0,
      decoded_body_bytes: navigations[0]?.decodedBodySize ?? 0,
      browser_transfer_bytes: navigations[0]?.transferSize ?? 0,
    };
    const resources = {
      count: entries.length,
      encoded_body_bytes: entries.reduce(
        (sum, item) => sum + item.encoded_body_bytes,
        0,
      ),
      decoded_body_bytes: entries.reduce(
        (sum, item) => sum + item.decoded_body_bytes,
        0,
      ),
      browser_transfer_bytes: entries.reduce(
        (sum, item) => sum + item.browser_transfer_bytes,
        0,
      ),
      zero_transfer_count: entries.filter(
        (item) => item.browser_transfer_bytes === 0,
      ).length,
    };
    return {
      measurement_scope: scope,
      measured_at_ms: performance.now(),
      navigation,
      resources,
      document_and_resources: {
        encoded_body_bytes:
          navigation.encoded_body_bytes + resources.encoded_body_bytes,
        decoded_body_bytes:
          navigation.decoded_body_bytes + resources.decoded_body_bytes,
        browser_transfer_bytes:
          navigation.browser_transfer_bytes + resources.browser_transfer_bytes,
      },
      completeness: {
        navigation_count: navigations.length,
        resource_timing_buffer_full: bufferFull,
        cross_origin_resource_count: entries.filter(
          (entry) => entry.cross_origin_http,
        ).length,
        service_worker_controlled: Boolean(navigator.serviceWorker.controller),
      },
      entries,
    };
  };
  Object.defineProperty(window, "homeTransferMeasurement", { value: capture });
  return capture;
}

type HomeTransferWindow = Window & {
  homeTransferMeasurement: ReturnType<typeof installHomeTransferMeasurement>;
};

// Keep every viewport assertion and capture in its own original bounded test.
for (const [width, height] of [
  [320, 640],
  [360, 740],
  [390, 844],
  [768, 1024],
  [1280, 900],
  [1440, 900],
  [844, 390],
] as const) {
  test(`equal-game homepage reflows at ${String(width)} by ${String(height)}`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      scrollTo(0, 0);
    });
    // P-1: the ladder hero replaced the ascend hero, the character showcase
    // and the rank journey.
    await expect(
      page.locator(".ascend-hero, .world-showcase, #rank-journey"),
    ).toHaveCount(0);
    const boxes = await page.locator(".home-title").evaluate((element) => {
      const hero = element.closest(".home-hero")?.getBoundingClientRect();
      const text = element.getBoundingClientRect();
      if (!hero) throw new Error("Hero missing");
      return {
        top: text.top,
        bottom: text.bottom,
        heroTop: hero.top,
        heroBottom: hero.bottom,
      };
    });
    expect(boxes.top).toBeGreaterThanOrEqual(boxes.heroTop);
    expect(boxes.bottom).toBeLessThanOrEqual(boxes.heroBottom);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.locator(".home-hero").screenshot({
      path: `.cache/di04-home-hero-${info.project.name}-${String(width)}.png`,
    });
    await page.locator('section[aria-labelledby="home-services"]').screenshot({
      path: `.cache/di04-home-boost-${info.project.name}-${String(width)}.png`,
    });
  });
}

// R-034 replaced the five-tab service explorer: one whole-row link per
// active service of the lead game. Card #456 replaced D9's footnote with the
// game key row.
test("every homepage service row leads to its service and enlarged text reflows", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const lead = await leadGame(page);
  const active = activeServices(lead);
  const rows = page.locator(
    'section[aria-labelledby="home-services"] .service-rows > li',
  );
  await expect(rows).toHaveCount(active.length);
  for (const [index, service] of active.entries())
    await expect(rows.nth(index).locator("a.service-row")).toHaveAttribute(
      "href",
      serviceHref(lead.slug, service),
    );
  // Card #456: the key row names the games; the lead game's key is current.
  const keys = page.getByRole("navigation", { name: "Games on PLAYORA" });
  if (await keys.count())
    await expect(keys.locator('a[aria-current="true"] bdi')).toHaveText(
      lead.name,
    );
  await rows.first().locator("a.service-row").click();
  await expect(page).toHaveURL(serviceHref(lead.slug, active[0] ?? "boost"));
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.goBack();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page
    .locator(".home-hero")
    .screenshot({ path: `.cache/di04-home-${info.project.name}-text200.png` });
});

test("game discovery keeps the game shell through services, account browsing, reload and history", async ({
  page,
}, info) => {
  const slug = fixture(info.project.name, "discovery_mlbb");
  await page.goto(`/games/${slug}`);
  const name = "Mobile Legends";
  await expect(
    page.getByRole("heading", { level: 1, name, exact: true }),
  ).toBeVisible();
  // Game pages have no stats strip (STATS234).
  await expect(
    page.getByRole("region", { name: `${name} at a glance` }),
  ).toHaveCount(0);
  // Owner decision 2 (13 November): every service link is in the first
  // screen, so the service rows come before the featured offers.
  const chooser = await page.locator(".game-services").boundingBox();
  const offer = await page.locator(".featured-offers").boundingBox();
  if (offer) expect(chooser?.y ?? 0).toBeLessThan(offer.y);
  // R-038: the game bar is the shell's persistent part across client moves.
  const bar = page.getByRole("navigation", { name: `${name} sections` });
  await bar.evaluate((element) => {
    element.dataset.identity = "preserved";
  });
  await page
    .locator(".game-services a.service-row")
    .filter({ hasText: "Boosting" })
    .click();
  await expect(page).toHaveURL(`/games/${slug}/boosting`);
  await expect(
    page.getByRole("heading", { level: 1, name: `${name} boosting` }),
  ).toBeFocused();
  await expect(bar).toHaveAttribute("data-identity", "preserved");
  await expect(page.locator(".game-services")).toHaveCount(0);
  // F-09 (catalog/game-discovery.tsx): a service page shows "… highlights"
  // only from two featured offers for that service (one would repeat an
  // item its own list shows); the hub's row shows any count.
  const discovery = (await (
    await page.request.get(
      `/api/v1/catalog/games/${slug}/discovery?metrics=off`,
    )
  ).json()) as {
    promotions: {
      service: string;
      starts_at: string;
      ends_at?: string;
      remaining?: number;
    }[];
  };
  const now = Date.now();
  const boostOffers = discovery.promotions.filter(
    (item) =>
      item.service === "boost" &&
      Date.parse(item.starts_at) <= now &&
      (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
      item.remaining !== 0,
  ).length;
  if (boostOffers > 1) {
    await expect(
      page.getByRole("heading", { level: 2, name: "Boosting highlights" }),
    ).toBeVisible();
    await expect(
      page.locator(".featured-offers .home-offer-grid > li"),
    ).toHaveCount(boostOffers);
  } else {
    await expect(page.locator(".featured-offers")).toHaveCount(0);
  }
  await bar.getByRole("link", { name, exact: true }).click();
  await expect(page).toHaveURL(`/games/${slug}`);
  const accounts = page
    .locator(".game-services a.service-row")
    .filter({ hasText: "Accounts" });
  if (await accounts.count()) {
    await accounts.click();
    await expect(
      page.getByRole("heading", { level: 1, name: `${name} accounts` }),
    ).toBeFocused();
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(bar).toHaveAttribute("data-identity", "preserved");
    await expect(page.locator(".featured-offers")).toHaveCount(0);
    await page
      .getByLabel("Search accounts", { exact: true })
      .fill("no matching fixture");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/search=no\+matching\+fixture/);
    const accountsTitle = page.getByRole("heading", {
      level: 1,
      name: `${name} accounts`,
    });
    await expect(accountsTitle).toBeVisible();
    await page.reload();
    await expect(accountsTitle).toBeVisible();
    await page.goBack();
    await expect(accountsTitle).toBeVisible();
    await bar.getByRole("link", { name, exact: true }).click();
  }
  await expect(page).toHaveURL(`/games/${slug}`);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const game of ["mlbb", "wow", "lol", "valorant", "dota", "wildrift"]) {
  test(`game ${game} framing remains accessible across viewports`, async ({
    page,
  }, info) => {
    await page.goto(
      `/games/${fixture(info.project.name, `discovery_${game}`)}`,
    );
    // P-5 / R-039: the hub header (banner, thumbnail or name) replaced the
    // stage art.
    for (const width of [1280, 768, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const header = page.locator(".game-hub-header");
      await expect(header).toBeVisible();
      await expect(header.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await header.screenshot({
        path: `.cache/di04-game-${game}-${info.project.name}-${String(width)}.png`,
      });
    }
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test("device motion and FAQ keyboard controls remain usable without preference UI", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  // DESIGN §10.2 rule 4: the root carries data-motion="reduce" until
  // hydration, then only while the device (or the setting) reduces motion.
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-hydrated", "");
  await expect(root).not.toHaveAttribute("data-motion", /./);
  await expect(
    page.getByRole("button", { name: /background motion|device motion/i }),
  ).toHaveCount(0);
  await expect(
    page.getByText("How these statistics are measured", { exact: true }),
  ).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(root).toHaveAttribute("data-motion", "reduce");
  await page.reload();
  await expect(root).toHaveAttribute("data-hydrated", "");
  await expect(root).toHaveAttribute("data-motion", "reduce");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const question = page.locator(".home-questions .disclosure-trigger").first();
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.locator(".home-questions .disclosure[data-open]"),
  ).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(
    page.locator(".home-questions .disclosure[data-open]"),
  ).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `.cache/di04-home-static-${info.project.name}.png`,
    fullPage: true,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(root).not.toHaveAttribute("data-motion", /./);
});

test("no-JS and failed artwork preserve readable content and native game anchors", async ({
  browser,
}, info) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: info.project.use.viewport ?? { width: 1280, height: 720 },
  });
  try {
    const page = await context.newPage();
    const origin = info.project.use.baseURL ?? "http://127.0.0.1:4173";
    await page.goto(origin);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Without scripting the hero's service links are native anchors.
    const links = page.locator("nav.home-hero-links a");
    await expect(links.first()).toBeVisible();
    // Every picture fails: the content stays readable and the links work.
    const failures = new Set<string>();
    await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, async (route) => {
      if (route.request().resourceType() !== "image") return route.continue();
      failures.add(new URL(route.request().url()).pathname);
      return route.abort();
    });
    await page.goto(origin);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Questions", exact: true }),
    ).toBeVisible();
    const first = links.first();
    const href = await first.getAttribute("href");
    if (!href) throw new Error("Hero service link missing its native href");
    await first.click();
    await expect(page).toHaveURL(origin + href);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  } finally {
    await context.close();
  }
});

test("homepage respects transfer and layout-shift budgets under production CSP", async ({
  page,
}, info) => {
  await mkdir(".cache", { recursive: true });
  const pendingRequests = new Set<Request>();
  const failedRequests: { path: string; error: string }[] = [];
  const httpErrors: { path: string; status: number }[] = [];
  let networkVersion = 0;
  let lastNetworkActivity = Date.now();
  const networkActivity = () => {
    networkVersion += 1;
    lastNetworkActivity = Date.now();
  };
  page.on("request", (request) => {
    if (!/^https?:/.test(request.url())) return;
    pendingRequests.add(request);
    networkActivity();
  });
  page.on("requestfinished", (request) => {
    if (pendingRequests.delete(request)) networkActivity();
  });
  page.on("requestfailed", (request) => {
    if (!pendingRequests.delete(request)) return;
    failedRequests.push({
      path: new URL(request.url()).pathname,
      error:
        request.failure()?.errorText.match(/^net::[A-Z_]+$/)?.[0] ??
        "request_failed",
    });
    networkActivity();
  });
  page.on("response", (response) => {
    if (response.status() < 400 || !/^https?:/.test(response.url())) return;
    httpErrors.push({
      path: new URL(response.url()).pathname,
      status: response.status(),
    });
    networkActivity();
  });
  const networkSnapshot = () => ({
    pending_request_count: pendingRequests.size,
    pending_requests: [...pendingRequests].map(
      (request) => new URL(request.url()).pathname,
    ),
    failed_requests: failedRequests.map((request) => ({ ...request })),
    http_error_responses: httpErrors.map((response) => ({ ...response })),
    frame_count: page.frames().length,
    service_worker_count: page.context().serviceWorkers().length,
  });
  await page.addInitScript(installHomeTransferMeasurement);
  await page.addInitScript(() => {
    const supported = PerformanceObserver.supportedEntryTypes;
    const result = {
      cls: supported.includes("layout-shift") ? 0 : null,
      lcp: supported.includes("largest-contentful-paint") ? 0 : null,
      violations: [] as string[],
    };
    Object.defineProperty(window, "homeLabMetrics", { value: result });
    if (result.cls !== null)
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            hadRecentInput: boolean;
            value: number;
          };
          if (!shift.hadRecentInput && result.cls !== null)
            result.cls += shift.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    if (result.lcp !== null)
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) result.lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    document.addEventListener("securitypolicyviolation", (event) => {
      result.violations.push(event.violatedDirective);
    });
  });
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain(
    "style-src 'self'",
  );
  await expect(page.locator(".home-title")).toBeVisible();
  // P-4: one portal, the face of the floating plate, at every width (5
  // December 2026; before, from 1024 only).
  const portal = page.locator(".home-portal img");
  const portalShown = (await portal.count()) > 0 && (await portal.isVisible());
  if (portalShown)
    await expect
      .poll(() =>
        portal.evaluate((image) => (image as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
  const services = page.locator('section[aria-labelledby="home-services"]');
  await services.scrollIntoViewIfNeeded();
  const frameIntervals = await services.evaluate(async (scene) => {
    const rect = scene.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const travel = rect.height - window.innerHeight;
    return new Promise<number[]>((resolve) => {
      const samples: number[] = [];
      let previous = 0;
      let frame = 0;
      const tick = (now: number) => {
        if (previous) samples.push(now - previous);
        previous = now;
        window.scrollTo(0, top + travel * (0.25 + frame / 40));
        frame += 1;
        if (frame < 25) requestAnimationFrame(tick);
        else resolve(samples);
      };
      requestAnimationFrame(tick);
    });
  });
  const report = await page.evaluate((network) => {
    const metrics = (
      window as unknown as Window & {
        homeLabMetrics: {
          cls: number | null;
          lcp: number | null;
          violations: string[];
        };
      }
    ).homeLabMetrics;
    const resources = performance.getEntriesByType(
      "resource",
    ) as PerformanceResourceTiming[];
    const largest = resources
      .map((item) => ({
        path: new URL(item.name).pathname,
        bytes: item.encodedBodySize,
        decoded: item.decodedBodySize,
      }))
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 15);
    const observation = (
      window as unknown as HomeTransferWindow
    ).homeTransferMeasurement("existing_budget_checkpoint");
    return {
      ...metrics,
      transfer_observations: [
        {
          ...observation,
          completeness: { ...observation.completeness, ...network },
        },
      ],
      largest,
      viewport: [innerWidth, innerHeight],
      bytes: resources.reduce((sum, item) => sum + item.encodedBodySize, 0),
      remoteResources: resources.filter(
        (item) => new URL(item.name).origin !== location.origin,
      ).length,
      // P-4: the portal plate is the homepage's one picture.
      image: resources
        .filter((item) => /\/artwork\/portal\//.test(item.name))
        .map((item) => ({
          path: new URL(item.name).pathname,
          bytes: item.encodedBodySize,
        })),
    };
  }, networkSnapshot());
  const characterBytes = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((item) => item.name.includes("/characters/"))
      .reduce(
        (sum, item) =>
          sum + (item as PerformanceResourceTiming).encodedBodySize,
        0,
      ),
  );

  const checkpointEvidence = {
    profile: `Local production SSR, unthrottled ${info.project.use.browserName ?? "chromium"}; unsupported performance metrics are null, not field Web Vitals`,
    ...report,
    characterBytes,
    frameIntervals,
    transfer_metric_definitions: {
      encoded_body_bytes:
        "Observed encoded response bodies, including cache payloads; excludes headers and transport overhead.",
      browser_transfer_bytes:
        "Browser-reported transferSize estimate with standardized header/cache rules; not exact wire bytes.",
      scope_limits:
        "Default homepage only; no carousel clicks, media playback, navigation or long-duration refresh soak.",
    },
  };
  // Freeze and save the original checkpoint before the extra walk can fail or alter metrics.
  await writeFile(
    `.cache/home-lab-${info.project.name}.json`,
    JSON.stringify(checkpointEvidence, null, 2),
  );
  const walk = await page.evaluate(async () => {
    const started = performance.now();
    const timeoutMs = 8_000;
    const maxSteps = 128;
    let steps = 0;
    let renderingTimedOut = false;
    const render = () =>
      new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => {
          resolve(false);
        }, 250);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            clearTimeout(timer);
            resolve(true);
          }),
        );
      });
    const position = () => {
      const height = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
      );
      const footer = document.querySelector("footer")?.getBoundingClientRect();
      return {
        final_scroll_y: scrollY,
        viewport: [innerWidth, innerHeight],
        document_height: height,
        footer_reached: Boolean(
          footer &&
          footer.bottom >= 0 &&
          footer.bottom <= innerHeight + 1 &&
          scrollY + innerHeight >= height - 1,
        ),
      };
    };
    scrollTo({ top: 0, behavior: "instant" });
    renderingTimedOut = !(await render());
    while (
      !renderingTimedOut &&
      steps < maxSteps &&
      performance.now() - started < timeoutMs
    ) {
      const current = position();
      if (current.footer_reached) break;
      scrollTo({
        top: Math.min(
          scrollY + Math.max(1, innerHeight * 0.75),
          current.document_height - innerHeight,
        ),
        behavior: "instant",
      });
      steps += 1;
      renderingTimedOut = !(await render());
    }
    const final = position();
    return {
      ...final,
      steps,
      max_steps: maxSteps,
      timeout_ms: timeoutMs,
      elapsed_ms: performance.now() - started,
      timed_out:
        !final.footer_reached && performance.now() - started >= timeoutMs,
      step_limit_reached: !final.footer_reached && steps >= maxSteps,
      rendering_timed_out: renderingTimedOut,
    };
  });
  const fontsReady = await page.evaluate(
    async () =>
      new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => {
          resolve(false);
        }, 3_000);
        void document.fonts.ready.then(() => {
          clearTimeout(timer);
          resolve(true);
        });
      }),
  );
  const quietWindowMs = 500;
  const quietTimeoutMs = 5_000;
  const quietStarted = Date.now();
  while (
    Date.now() - quietStarted < quietTimeoutMs &&
    (pendingRequests.size > 0 ||
      Date.now() - lastNetworkActivity < quietWindowMs)
  ) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const versionAtCapture = networkVersion;
  const networkAtCapture = networkSnapshot();
  const finalObservation = await page.evaluate((network) => {
    const observation = (
      window as unknown as HomeTransferWindow
    ).homeTransferMeasurement("full_scroll_default_homepage");
    const footer = document.querySelector("footer")?.getBoundingClientRect();
    const height = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
    );
    return {
      ...observation,
      completeness: { ...observation.completeness, ...network },
      final_position: {
        final_scroll_y: scrollY,
        viewport: [innerWidth, innerHeight],
        document_height: height,
        footer_reached: Boolean(
          footer &&
          footer.bottom >= 0 &&
          footer.bottom <= innerHeight + 1 &&
          scrollY + innerHeight >= height - 1,
        ),
      },
    };
  }, networkAtCapture);
  const quietAtCapture =
    networkVersion === versionAtCapture &&
    pendingRequests.size === 0 &&
    Date.now() - lastNetworkActivity >= quietWindowMs;
  const checkpointObservation = report.transfer_observations[0];
  const complete =
    checkpointObservation !== undefined &&
    finalObservation.completeness.navigation_count === 1 &&
    finalObservation.navigation.encoded_body_bytes > 0 &&
    finalObservation.resources.count >= checkpointObservation.resources.count &&
    finalObservation.resources.encoded_body_bytes >= report.bytes &&
    !finalObservation.completeness.resource_timing_buffer_full &&
    finalObservation.completeness.cross_origin_resource_count === 0 &&
    finalObservation.completeness.pending_request_count === 0 &&
    finalObservation.completeness.failed_requests.length === 0 &&
    finalObservation.completeness.http_error_responses.length === 0 &&
    finalObservation.completeness.frame_count === 1 &&
    finalObservation.completeness.service_worker_count === 0 &&
    page.frames().length === 1 &&
    page.context().serviceWorkers().length === 0 &&
    !finalObservation.completeness.service_worker_controlled &&
    walk.footer_reached &&
    finalObservation.final_position.footer_reached &&
    !walk.timed_out &&
    !walk.step_limit_reached &&
    !walk.rendering_timed_out &&
    fontsReady &&
    quietAtCapture;
  const fullScroll = {
    ...finalObservation,
    completeness: { ...finalObservation.completeness, complete },
    walk: {
      ...walk,
      final_position: finalObservation.final_position,
      fonts_ready: fontsReady,
      fonts_timeout_ms: 3_000,
      fonts_timed_out: !fontsReady,
      quiet_window_ms: quietWindowMs,
      quiet_timeout_ms: quietTimeoutMs,
      quiet_wait_ms: Date.now() - quietStarted,
      quiet_at_capture: quietAtCapture,
      quiet_timed_out:
        !quietAtCapture && Date.now() - quietStarted >= quietTimeoutMs,
      capture_changed_during_snapshot: networkVersion !== versionAtCapture,
      network_version_before_capture: versionAtCapture,
      network_version_after_capture: networkVersion,
      network_after_capture: networkSnapshot(),
    },
  };
  const evidence = JSON.stringify(
    {
      ...checkpointEvidence,
      transfer_observations: [...report.transfer_observations, fullScroll],
    },
    null,
    2,
  );
  await writeFile(`.cache/home-lab-${info.project.name}.json`, evidence);
  await info.attach(`homepage-lab-${info.project.name}`, {
    body: evidence,
    contentType: "application/json",
  });
  if (info.project.use.browserName === "chromium")
    expect(report.cls).not.toBeNull();
  if (report.cls !== null) expect(report.cls).toBeLessThanOrEqual(0.1);
  expect(report.bytes).toBeLessThan(1024 * 1024);
  expect(report.remoteResources).toBe(0);
  expect(report.violations).toEqual([]);
  expect(report.image).toHaveLength(portalShown ? 1 : 0);
  expect(characterBytes).toBe(0);
  expect(
    fullScroll.completeness.complete,
    "Full-scroll transfer capture is incomplete; inspect saved evidence",
  ).toBe(true);
});

// 04 §2.6 replaced the review carousel: three static reviews, and no
// section at all while fewer than three are published, while loading or on
// failure. Unreadable figures show nothing either (STATS234).
test("public evidence states and the three static reviews stay clear", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let failed = true;
  await page.route("**/api/v1/site/figures", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        failed
          ? { services: "invalid fixture" }
          : {
              as_of: new Date().toISOString(),
              stale_at: new Date(Date.now() + 300_000).toISOString(),
              services: ["boost", "shop"],
              offer_floor: 100,
              region_examples: [],
              support_24_7: false,
            },
      ),
    }),
  );
  await page.route("**/api/v1/public/reviews", (route) =>
    route.fulfill({
      status: failed ? 503 : 200,
      contentType: "application/json",
      body: JSON.stringify(
        failed
          ? { code: "unavailable" }
          : {
              items: Array.from({ length: 8 }, (_, index) => ({
                slug: "synthetic",
                game: `Fixture game ${String(index + 1)}`,
                review: {
                  id: `review-${String(index)}`,
                  rating: index % 2 ? 1 : 5,
                  body: "Synthetic feedback used only to verify this section.",
                  feedback: [],
                  response: "",
                  policy_content: "Fixture policy",
                  purchase_status:
                    index === 0 ? "refund_recorded" : "verified_purchase",
                  published_at: "2026-09-26T12:00:00Z",
                  updated_at: "2026-09-26T12:00:00Z",
                },
              })),
            },
      ),
    }),
  );
  await page.goto("/");
  const reviews = page.getByRole("region", { name: "What buyers say" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(reviews).toHaveCount(0);
  await expect(page.getByText(/temporarily unavailable/i)).toHaveCount(0);
  await expect(page.getByText(/snapshot/i)).toHaveCount(0);
  await expect(page.locator(".catalog-snapshot, .hero-figures")).toHaveCount(0);
  failed = false;
  await page.reload();
  const cards = reviews.locator(".home-review-grid > li");
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).not.toContainText("Verified buyer");
  await expect(cards.nth(1)).toContainText("Verified buyer");
  await expect(reviews.getByRole("button")).toHaveCount(0);
  await expect(
    reviews.getByRole("link", { name: "All reviews" }),
  ).toHaveAttribute("href", /^\/games\/[^/]+\/reviews$/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// The footer horizon picture went with the redesign (R21 footer). What it
// guarded stays: with every picture failing, the footer's links work by
// keyboard. Card #558: the four columns are always open, each a navigation
// named by its heading, with Help in the same place on every page (DESIGN
// §7.3, WCAG 3.2.6); the phone disclosures are gone.
test("homepage footer navigation stays usable when pictures fail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  let failed = false;
  await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, async (route) => {
    if (route.request().resourceType() === "image") {
      failed = true;
      await route.abort();
    } else {
      await route.fallback();
    }
  });
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await footer.scrollIntoViewIfNeeded();
  await expect.poll(() => failed).toBe(true);
  for (const name of ["Games", "Buy and sell", "Help", "Policies"]) {
    const column = footer.getByRole("navigation", { name, exact: true });
    await expect(column).toBeVisible();
    await expect(column.getByRole("heading", { level: 2 })).toHaveText(name);
  }
  await expect(
    footer.getByRole("button", { name: "Help", exact: true }),
  ).toHaveCount(0);
  const help = footer.getByRole("navigation", { name: "Help", exact: true });
  await expect(
    help.getByRole("link", { name: "Contact", exact: true }),
  ).toHaveAttribute("href", "/contact");
  await expect(
    help.getByRole("link", { name: "Messages", exact: true }),
  ).toHaveAttribute("href", "/support");
  const link = help.getByRole("link", { name: "How PLAYORA works" });
  await expect(link).toBeVisible();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/how-it-works$/);
});

test("the selected tool's sheets follow the root sheet in the first HTML (card #461)", async ({
  page,
}) => {
  await page.goto("/");
  const game = await leadGame(page);
  const html = await (await page.request.get(`/?game=${game.slug}`)).text();
  const sheets = [
    ...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g),
  ].map((match) => ({
    href: (match[1] ?? "").replace(/#.*$/, ""),
    at: match.index,
  }));
  const root = sheets.find((sheet) =>
    /^\/assets\/root-[\w-]+\.css$/.test(sheet.href),
  );
  expect(root?.at).toBeLessThan(html.indexOf("</head>"));
  // A tool's sheets are linked in place, after every sheet of the root, so
  // its `@layer features` never comes first; none repeats a head sheet.
  const tool = sheets.filter((sheet) => sheet.at > html.indexOf("<main"));
  if (/rel="modulepreload" href="\/assets\/tool-/.test(html))
    expect(tool.length).toBeGreaterThan(0);
  for (const sheet of tool)
    expect(sheet.at).toBeGreaterThan(html.indexOf("</head>"));
  expect(new Set(sheets.map((sheet) => sheet.href)).size).toBe(sheets.length);
  // After hydration Vite keeps its own head copy of each, so a later page
  // that needs one (a dialog, the order form) still has it once the home
  // page and its in-place links are gone.
  await page.goto(`/?game=${game.slug}`);
  await page.waitForLoadState("networkidle");
  const missing = await page.evaluate(() => {
    const path = (link: HTMLLinkElement) => new URL(link.href).pathname;
    const head = new Set(
      [
        ...document.head.querySelectorAll<HTMLLinkElement>(
          "link[rel=stylesheet]",
        ),
      ].map(path),
    );
    return [
      ...document.querySelectorAll<HTMLLinkElement>(
        "main link[rel=stylesheet]",
      ),
    ]
      .map(path)
      .filter((sheet) => !head.has(sheet));
  });
  expect(missing).toEqual([]);
});
