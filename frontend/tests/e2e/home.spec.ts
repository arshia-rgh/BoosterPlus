import { expect, test, type Page, type Request } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { fixture } from "./identity-fixtures";
import { clipped } from "./home-page";
import { listingSchema } from "../../app/catalog/model";
import { activeServices } from "../../app/catalog/game-state";
import { discoveryViewSchema } from "../../app/catalog/public-discovery";
import { serviceHref } from "../../app/experience/navigation";

// Card #559 rebuilt the homepage to the canvas Main board: the game rail and
// portal, the climb band, the service cards, featured offers, every game on
// one wallet, how buying works, the promises, selling and the questions.
// These run on the real server and its seeded catalog. The browser
// environment publishes no game with a rank progression, so the climb band
// (Now / Goal, the estimate and "Build this climb") is in home-climb.spec.ts
// on a synthetic catalog.

/** A seeded game read from the published catalog, every page of it. */
async function catalogGame(page: Page, slug: string) {
  let after = "";
  do {
    const listing = listingSchema.parse(
      await (
        await page.request.get(
          "/api/v1/catalog/games" +
            (after ? `?after=${encodeURIComponent(after)}` : ""),
        )
      ).json(),
    );
    const game = listing.games.find((item) => item.slug === slug);
    if (game) return game;
    after = listing.next;
  } while (after);
  throw new Error(`The catalog has no game ${slug}`);
}

/** The seeded Mobile Legends game: boosting and accounts, one featured offer. */
const seededGame = (project: string) => fixture(project, "discovery_mlbb");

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
  test(`homepage reflows at ${String(width)} by ${String(height)}`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      scrollTo(0, 0);
    });
    // P-1: the ascend hero, the character showcase and the rank journey
    // stay gone.
    await expect(
      page.locator(".ascend-hero, .world-showcase, #rank-journey"),
    ).toHaveCount(0);
    const boxes = await page.locator("#home-title").evaluate((element) => {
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

// DESIGN §1.3 principle 1 (task first): the hero's primary action is inside
// the first screen at 390 × 844 and 1440 × 900, in English and Arabic.
for (const lang of ["en", "ar"] as const)
  test(`the hero's primary action is inside the first screen (${lang})`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const slug = seededGame(info.project.name);
    await page.goto(`${lang === "ar" ? "/ar" : "/"}?game=${slug}`);
    const primary = page.locator(
      'section.home-hero .home-actions .btn[data-variant="primary"]',
    );
    await expect(primary).toHaveCount(1);
    for (const [width, height] of [
      [390, 844],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => {
        scrollTo(0, 0);
      });
      const bottom = await primary.evaluate(
        (element) => element.getBoundingClientRect().bottom + scrollY,
      );
      expect(
        bottom,
        `${String(width)} × ${String(height)}`,
      ).toBeLessThanOrEqual(height);
    }
  });

// R-034 and card #559: the hero's actions (two of boosting, shop and
// accounts) and one card per active service lead to their pages.
test("the hero actions and every service card lead to their pages, and enlarged text reflows", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const slug = seededGame(info.project.name);
  const game = await catalogGame(page, slug);
  const active = activeServices(game);
  await page.goto(`/?game=${slug}`);
  const labels = {
    boost: "Build a climb",
    shop: "Open the shop",
    accounts: "Browse accounts",
  } as const;
  const shown = (["boost", "shop", "accounts"] as const)
    .filter((service) => active.includes(service))
    .slice(0, 2);
  const actions = page.locator("section.home-hero .home-actions a");
  await expect(actions).toHaveText(shown.map((service) => labels[service]));
  // The seeded game publishes no rank progression, so "Build a climb" is
  // the boosting page rather than a configurator.
  for (const [index, service] of shown.entries())
    await expect(actions.nth(index)).toHaveAttribute(
      "href",
      serviceHref(slug, service),
    );
  const cards = page.locator(
    'section[aria-labelledby="home-services"] a.home-service',
  );
  await expect(cards).toHaveCount(active.length);
  for (const [index, service] of active.entries()) {
    await expect(cards.nth(index)).toHaveAttribute(
      "href",
      serviceHref(slug, service),
    );
    await cards.nth(index).click();
    await expect(page).toHaveURL(serviceHref(slug, service));
    const heading = page.getByRole("heading", { level: 1 });
    if (index === 0) await expect(heading).toBeFocused();
    else await expect(heading).toBeVisible();
    await page.goBack();
    await expect(page.locator("section.home-hero")).toHaveAttribute(
      "data-game",
      slug,
    );
  }
  await actions.first().click();
  await expect(page).toHaveURL(serviceHref(slug, shown[0] ?? "boost"));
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

// Card #456 and #559: rail items are plain links to `?game=`; the selected
// one is current, and a closed game's portal says so and names an open one.
test("the game rail switches the selected game, and a paused game says so", async ({
  page,
}, info) => {
  const open = seededGame(info.project.name);
  const paused = fixture(info.project.name, "discovery_wildrift");
  await page.goto(`/?game=${open}`);
  const hero = page.locator("section.home-hero");
  const rail = hero.getByRole("navigation", { name: "Games", exact: true });
  const current = rail.locator(`a[data-game="${open}"]`);
  await expect(hero).toHaveAttribute("data-game", open);
  await expect(current).toHaveAttribute("aria-current", "true");
  await expect(current).toContainText("Open now");
  await expect(rail.locator('a[aria-current="true"]')).toHaveCount(1);
  const item = rail.locator(`a[data-game="${paused}"]`);
  await expect(item).toContainText("Wild Rift");
  await expect(item).toContainText("Paused");
  // The open game the note names: the first open one on the rail.
  const other =
    (await rail
      .locator("a[data-open] .home-rail-name")
      .first()
      .textContent()) ?? "";
  expect(other).not.toBe("");
  await item.click();
  await expect(page).toHaveURL(`/?game=${paused}`);
  await expect(hero).toHaveAttribute("data-game", paused);
  await expect(item).toHaveAttribute("aria-current", "true");
  await expect(current).not.toHaveAttribute("aria-current", /./);
  await expect(hero.getByRole("heading", { level: 1 })).toContainText(
    "Wild Rift",
  );
  const note = hero.locator(".ui-note");
  await expect(note).toContainText("Wild Rift is paused for now.");
  await expect(note).toContainText(`${other} is open now.`);
  await expect(hero.locator(".home-actions")).toHaveCount(0);
  // Nothing to buy for a closed game: no services, offers or selling.
  await expect(
    page.locator(
      'section[aria-labelledby="home-services"], section[aria-labelledby="home-offers"]',
    ),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Start selling" })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(hero).toHaveAttribute("data-game", paused);
  await expect(item).toHaveAttribute("aria-current", "true");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

// R-035 and card #493: a featured offer of an active service, its exact
// price as the API states it, leads to its own page.
test("a featured offer leads to its page", async ({ page }, info) => {
  const slug = seededGame(info.project.name);
  const discovery = discoveryViewSchema.parse(
    await (
      await page.request.get(
        `/api/v1/catalog/games/${slug}/discovery?metrics=off`,
      )
    ).json(),
  );
  const offer = discovery.promotions.find(
    (item) => item.target === "package" && item.package,
  );
  if (!offer?.package) throw new Error("The seeded game has no package offer");
  await page.goto(`/?game=${slug}`);
  const section = page.getByRole("region", { name: "Featured offers" });
  await expect(
    section.getByRole("link", { name: "All Mobile Legends offers" }),
  ).toHaveAttribute("href", `/games/${slug}`);
  const card = section.locator(".home-offer").filter({ hasText: offer.title });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Boosting · Mobile Legends");
  // USD has two minor digits; the API amount, never a fixed figure.
  await expect(card.locator(".home-money")).toContainText(
    (Number(offer.amount_minor) / 100).toFixed(2),
  );
  const search = offer.variant ? `?variant=${offer.variant}` : "";
  const href = `/games/${slug}/packages/${offer.package}${search}`;
  const link = card.getByRole("link", { name: offer.title });
  await expect(link).toHaveAttribute("href", href);
  await link.click();
  await expect(page).toHaveURL(href);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("Start selling opens the account submission", async ({ page }, info) => {
  const slug = seededGame(info.project.name);
  const target = `/sell/new?slug=${slug}`;
  await page.goto(`/?game=${slug}`);
  const sell = page.getByRole("region", {
    name: "Sell your Mobile Legends account",
  });
  await expect(sell.getByRole("listitem")).toHaveCount(3);
  const start = sell.getByRole("link", { name: "Start selling" });
  await expect(start).toHaveAttribute("href", target);
  await start.click();
  // Signed out, the submission asks for sign-in first and returns to it.
  await expect
    .poll(() => {
      const url = new URL(page.url());
      return (
        `${url.pathname}${url.search}` === target ||
        (url.pathname === "/login" &&
          url.searchParams.get("returnTo") === target)
      );
    })
    .toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // #603: signed in, the chosen game's form opens without the game chooser.
  if (new URL(page.url()).pathname === "/sell/new")
    await expect(
      page.getByRole("heading", { name: "Sell your account" }),
    ).toBeHidden();
});

// §10.3: the portal floats and drifts with a Pause; the OS setting, the
// account's Reduce motion and "Animated scenes: Off" keep it still and hide
// the Pause. The questions open one at a time by keyboard.
test("Pause, reduced motion and the questions work by keyboard", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`/?game=${seededGame(info.project.name)}`);
  // DESIGN §10.2 rule 4: the root carries data-motion="reduce" until
  // hydration, then only while the device (or the setting) reduces motion.
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-hydrated", "");
  await expect(root).not.toHaveAttribute("data-motion", /./);
  const hero = page.locator("section.home-hero");
  const portal = hero.locator(".home-portal");
  await expect(portal).toHaveCSS("animation-name", "home-float");
  await expect(portal).toHaveCSS("animation-play-state", "running");
  const pause = hero.getByRole("button", { name: "Pause background motion" });
  await expect(pause).toBeVisible();
  // The Pause stands still outside the floating portal, so a pointer can
  // press it; Play is pressed by keyboard (WebKit does not focus a clicked
  // button, so focus is placed first).
  await pause.click();
  await expect(hero).toHaveAttribute("data-paused", "true");
  await expect(portal).toHaveCSS("animation-play-state", "paused");
  const play = hero.getByRole("button", { name: "Play background motion" });
  await play.focus();
  await page.keyboard.press("Enter");
  await expect(pause).toBeFocused();
  await expect(hero).not.toHaveAttribute("data-paused", /./);
  await expect(portal).toHaveCSS("animation-play-state", "running");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(root).toHaveAttribute("data-motion", "reduce");
  await expect(portal).toHaveCSS("animation-name", "none");
  await expect(pause).toBeHidden();
  await page.reload();
  await expect(root).toHaveAttribute("data-hydrated", "");
  await expect(root).toHaveAttribute("data-motion", "reduce");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const questions = page.locator(".home-faq-trigger");
  await expect(questions.first()).toBeVisible();
  await expect(
    page.locator('.home-faq-trigger[aria-expanded="true"]'),
  ).toHaveCount(0);
  const first = questions.first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.locator(`#${(await first.getAttribute("aria-controls")) ?? ""}`),
  ).toBeVisible();
  if ((await questions.count()) > 1) {
    const second = questions.nth(1);
    await second.focus();
    await page.keyboard.press("Space");
    await expect(second).toHaveAttribute("aria-expanded", "true");
    await expect(first).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(second).toHaveAttribute("aria-expanded", "false");
  } else {
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("aria-expanded", "false");
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `.cache/di04-home-static-${info.project.name}.png`,
    fullPage: true,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(root).not.toHaveAttribute("data-motion", /./);
  await expect(pause).toBeVisible();
  // Card #524: "Animated scenes: Off" holds the first frame.
  await page.evaluate(() => {
    localStorage.setItem("playora.scenes", "off");
  });
  await page.reload();
  await expect(hero).toHaveAttribute("data-still", "true");
  await expect(portal).toHaveCSS("animation-name", "none");
  await expect(pause).toBeHidden();
});

test("no-JS and failed artwork preserve readable content and native game links", async ({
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
    // Without scripting the rail and the hero's actions are native anchors.
    const rail = page.locator("section.home-hero a.home-rail-item");
    await expect(rail.first()).toBeVisible();
    await expect(
      page.locator("section.home-hero .home-actions a").first(),
    ).toHaveAttribute("href", /^\/games\//);
    // Every picture fails: the content stays readable and the links work.
    await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, async (route) => {
      if (route.request().resourceType() !== "image") return route.continue();
      return route.abort();
    });
    await page.goto(origin);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Questions", exact: true }),
    ).toBeVisible();
    const other = page
      .locator("section.home-hero a.home-rail-item:not([aria-current])")
      .first();
    const href = await other.getAttribute("href");
    const slug = await other.getAttribute("data-game");
    if (!href || !slug) throw new Error("Rail link missing its native href");
    await other.click();
    await expect(page).toHaveURL(origin + href);
    await expect(page.locator("section.home-hero")).toHaveAttribute(
      "data-game",
      slug,
    );
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  } finally {
    await context.close();
  }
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
      page.locator(".featured-offers .featured-row-grid > li"),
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
  await expect(page.locator("#home-title")).toBeVisible();
  // Card #559: the hero portal's picture is the selected game's banner,
  // shown while its kit art is approved, and the only banner fetched.
  const portal = page.locator(".home-portal-art");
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
      // Card #559: the portal banner is the homepage's one large picture.
      image: resources
        .filter((item) => /-banner-1920[-.]/.test(item.name))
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

// Card #559: at the canvas widths nothing widens the page, no service card
// or offer plate cuts its text, and axe finds nothing.
for (const width of [390, 768, 1440] as const)
  test(`the homepage passes axe and keeps every card whole at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/?game=${seededGame(info.project.name)}`);
    await expect(
      page.getByRole("region", { name: "Featured offers" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await clipped(page, ".home-portal-copy, .home-service, .home-offer"),
    ).toEqual([]);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

// Card #559 and 2.3: the Arabic homepage runs right to left, the rail stands
// on the start (right) side from 1024, and the game's name keeps its own
// direction inside the h1.
test("the Arabic homepage reads right to left", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const slug = seededGame(info.project.name);
  await page.goto(`/ar?game=${slug}`);
  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", "ar");
  await expect(root).toHaveAttribute("dir", "rtl");
  const hero = page.locator("section.home-hero");
  await expect(hero).toHaveAttribute("data-game", slug);
  await expect(hero.locator("h1 bdi")).toHaveText("Mobile Legends");
  await expect(
    hero.getByRole("navigation", { name: "الألعاب", exact: true }),
  ).toBeVisible();
  for (const width of [390, 1440] as const) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await clipped(page, ".home-portal-copy, .home-service, .home-offer"),
    ).toEqual([]);
    await hero.screenshot({
      path: info.outputPath(`home-hero-ar-${String(width)}.png`),
    });
  }
  const rail = await hero.locator(".home-rail").boundingBox();
  const portal = await hero.locator(".home-portal").boundingBox();
  if (!rail || !portal) throw new Error("Missing rail or portal");
  expect(rail.x).toBeGreaterThan(portal.x);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
