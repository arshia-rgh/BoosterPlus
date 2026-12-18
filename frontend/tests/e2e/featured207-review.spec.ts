import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// FEATURED207 rendered review states: synthetic offers on the real game page
// (live-estimate fixture app) and the real promotion editor in the staff
// shell. The page clock is paused so every label is deterministic.
const NOW = Date.parse("2026-10-30T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
// The clock pauses one second after NOW; times are relative to that instant.
const PAUSED = NOW + 1000;
const at = (ms: number) => new Date(PAUSED + ms).toISOString();
const servers: ViteDevServer[] = [];
let game: string;
let editor: string;

async function serve(root: string, cache: string) {
  const server = await createServer({
    configFile: false,
    envDir: false,
    // Separate dependency caches: concurrent optimizers for different roots
    // would otherwise reload each other's pages mid-test.
    cacheDir: fileURLToPath(
      new URL(`../../node_modules/.vite-${cache}`, import.meta.url),
    ),
    root: fileURLToPath(new URL(root, import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  servers.push(server);
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing isolated preview address");
  return `http://127.0.0.1:${String(address.port)}`;
}
test.beforeAll(async () => {
  game = await serve("../fixtures/live-estimate", "featured207-game");
  editor = await serve("../fixtures/featured207", "featured207-editor");
});
test.afterAll(async () => {
  await Promise.all(servers.map((server) => server.close()));
});

function offer(fields: Record<string, unknown>) {
  return {
    key: "deal",
    title: "Weekend rank push",
    description: "Two ranks with a reviewed booster.",
    service: "boost",
    target: "package",
    package: "pack",
    variant: "basic",
    release_id: "ui149",
    currency: "USD",
    amount_minor: "2500",
    starts_at: at(-HOUR),
    ends_at: at(3 * DAY + HOUR),
    priority: 5,
    indicative: true,
    ...fields,
  };
}
const variants = [
  offer({
    key: "sale",
    title: "Discounted rank push",
    amount_minor: "2000",
    original_minor: "2500",
    discount: {
      percent_off: 20,
      amount_off_minor: "500",
      ends_at: at(5 * HOUR),
      token: "token",
    },
    ends_at: at(5 * HOUR),
    remaining: 1,
    remaining_basis: "limit",
  }),
  offer({
    key: "coupon",
    title: "Coupon rank push",
    amount_minor: "2000",
    original_minor: "2500",
    coupon_code: "SPRINGWEEKEND2026",
    coupon_version: 1,
    ends_at: at(45_000),
  }),
  offer({
    key: "count_only",
    title: "Count-only offer",
    ends_at: undefined,
    remaining: 4,
    original_minor: "5000",
    discount: {
      percent_off: 50,
      amount_off_minor: "2500",
      ends_at: at(2 * HOUR),
      token: "count-sale",
    },
  }),
  offer({ key: "time_only", title: "Time-only offer", ends_at: at(2 * DAY) }),
  offer({
    key: "read",
    title: "Patch notes",
    service: "news",
    target: "news",
    article_slug: "patch",
    ends_at: at(40_000),
  }),
];

function hubOffers(promotions: { target: string }[]) {
  return Math.min(
    4,
    promotions.filter((item) => item.target !== "news").length,
  );
}

async function gamePage(page: Page, width: number, promotions = variants) {
  await page.setViewportSize({ width, height: 1000 });
  await page.clock.install({ time: NOW });
  await page.clock.pauseAt(PAUSED);
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const send = (json: unknown, status = 200) =>
      route.fulfill({ status, json });
    if (path.endsWith("/session"))
      return send({
        portal: "customer",
        user: null,
        csrf_token: "x".repeat(48),
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        capabilities: [],
        terms_version: "fixture",
        terms_url: "/terms",
      });
    if (path.endsWith("/discovery"))
      return send({
        game_id: "synthetic-game",
        release_id: "ui149",
        capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
          service,
          state: "active",
          description: "Isolated fixture",
          reason: "",
        })),
        promotions,
        metrics: [],
      });
    if (path.endsWith("/accounts") || path.endsWith("/shop"))
      return send({ items: [], next: "" });
    return send({ code: "not_found" }, 404);
  });
  await page.goto(`${game}/games/mobile-legends`);
  const section = page.getByRole("region", { name: "Featured offers" });
  // Card #560: the hub shows up to four Boosting, Shop and Accounts offers;
  // news offers are not featured there (canvas GameHub filters).
  await expect(section.locator(".game-offer")).toHaveCount(
    hubOffers(promotions),
  );
  await section.scrollIntoViewIfNeeded();
  return section;
}

for (const width of [320, 768, 1280]) {
  test(`chip and price variants at ${String(width)}px`, async ({
    page,
  }, info) => {
    const section = await gamePage(page, width);
    const countOnly = section
      .locator(".game-offer")
      .filter({ hasText: "Count-only offer" });
    await expect(countOnly.getByText("4 remaining")).toBeVisible();
    // No own relative end (EndsIn's <time> carries the exact end as its
    // title); "Discount ends" below has its own plain date <time>.
    await expect(countOnly.locator(".game-offer-meta time[title]")).toHaveCount(
      0,
    );
    await expect(countOnly.getByText(/Discount ends/)).toBeVisible();
    await expect(section).toContainText("1 remaining");
    await expect(section).toContainText("Ends in 5 hours");
    await expect(section).toContainText("Ends in under a minute");
    await expect(section).not.toContainText("Patch notes");
    await expect(section).toContainText("Ends in 2 days");
    await expect(
      section
        .locator(".game-offer")
        .filter({ hasText: "Discounted rank push" }),
    ).not.toContainText("Discount ends");
    await expect(section.getByText("SPRINGWEEKEND2026")).toBeVisible();
    // R-035 / P-2: the metadata line ("N remaining", "Ends in …") replaced
    // the badge and chip head.
    const head = section.locator(".game-offer-meta").first();
    const title = section.locator(".game-offer h3").first();
    // DESIGN §6.7: card content runs name (h3) first, then its labels, so the
    // metadata sits below the title and visual order matches the reading
    // order (no CSS `order` reversal).
    expect((await head.boundingBox())?.y ?? 0).toBeGreaterThan(
      (await title.boundingBox())?.y ?? 0,
    );
    expect(
      await title.evaluate(
        (node, other) =>
          Boolean(
            node.compareDocumentPosition(other) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        await head.elementHandle(),
      ),
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await section.screenshot({
      path: info.outputPath(`variants-${String(width)}.png`),
    });
    // Axe schedules timers, so let the paused clock run for the scan.
    await page.clock.resume();
    expect(
      (
        await new AxeBuilder({ page })
          .include('section[aria-labelledby="featured-offers-title"]')
          .analyze()
      ).violations,
    ).toEqual([]);
  });
}

test("hover and keyboard focus on priced and plain cards", async ({
  page,
}, info) => {
  const section = await gamePage(page, 1280);
  const priced = section.locator(".game-offer").first();
  // Card #560: no news card on the hub; the second kind of card is one
  // without a discount or a count.
  const plain = section
    .locator(".game-offer")
    .filter({ hasText: "Time-only offer" });
  await priced.hover();
  await page.waitForTimeout(300);
  await section.screenshot({ path: info.outputPath("hover-priced.png") });
  await plain.hover();
  await page.waitForTimeout(300);
  // DESIGN §15.1 item 1 / 05 M5: no glow layer on hover.
  expect(
    await plain.evaluate((card) => getComputedStyle(card, "::after").content),
  ).toBe("none");
  await section.screenshot({ path: info.outputPath("hover-plain.png") });
  await page.mouse.move(0, 0);
  // DESIGN §6: visible 2 px focus ring on every focused action. R-035: the
  // whole card is the link, so the ring is drawn on the card while its link
  // has keyboard focus.
  const ring = (link: Locator) =>
    link.evaluate((node) => {
      const card = node.closest(".game-offer");
      if (!card) return null;
      const style = getComputedStyle(card);
      return { style: style.outlineStyle, width: style.outlineWidth };
    });
  const pricedLink = priced.getByRole("link");
  await pricedLink.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(pricedLink).toBeFocused();
  expect(await ring(pricedLink)).toEqual({ style: "solid", width: "2px" });
  await page.waitForTimeout(300);
  await section.screenshot({ path: info.outputPath("focus-priced.png") });
  const plainLink = plain.getByRole("link");
  await plainLink.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(plainLink).toBeFocused();
  expect(await ring(plainLink)).toEqual({ style: "solid", width: "2px" });
  await page.waitForTimeout(300);
  await section.screenshot({ path: info.outputPath("focus-plain.png") });
});

// DESIGN §15.1 item 1 / 05 M5: the sheen is gone, so nothing sweeps over the
// card's body text; the price and the row's note (R-035: once, under the
// row, replacing the per-card footnote) stay readable at rest.
test("no sheen sweeps over body text", async ({ page }, info) => {
  const section = await gamePage(page, 1280, [
    offer({ remaining: 3, remaining_basis: "limit" }),
  ]);
  const card = section.locator(".game-offer").first();
  for (const pseudo of ["::before", "::after"])
    expect(
      await card.evaluate((node, which) => {
        const style = getComputedStyle(node, which);
        return { content: style.content, animation: style.animationName };
      }, pseudo),
    ).toEqual({ content: "none", animation: "none" });
  const note = section.getByText(
    "Not reserved. Price and availability are confirmed when you continue.",
  );
  await expect(note).toHaveCount(1);
  await expect(note).toBeVisible();
  await expect(card.locator(".game-money")).toBeVisible();
  await card.screenshot({ path: info.outputPath("card-at-rest.png") });
  await note.screenshot({ path: info.outputPath("card-footnote.png") });
  await page.clock.resume();
  expect(
    (
      await new AxeBuilder({ page })
        .include('section[aria-labelledby="featured-offers-title"]')
        .withRules(["color-contrast"])
        .analyze()
    ).violations,
  ).toEqual([]);
});

test("reduced motion and forced colours", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let section = await gamePage(page, 1280);
  await section.screenshot({ path: info.outputPath("reduced-motion.png") });
  await page.emulateMedia({
    reducedMotion: "no-preference",
    forcedColors: "active",
  });
  await page.reload();
  section = page.getByRole("region", { name: "Featured offers" });
  await expect(section.locator(".game-offer")).toHaveCount(hubOffers(variants));
  await section.screenshot({ path: info.outputPath("forced-colors.png") });
});

test("purchase limit field in the promotion editor", async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await page.route("**/api/v1/**", (route) =>
    route.fulfill({ status: 200, json: { items: [], next: "" } }),
  );
  await page.goto(`${editor}/`);
  const editorSection = page.getByRole("region", { name: "Featured offers" });
  const limit = editorSection.getByLabel("Purchase limit (optional)");
  await expect(limit).toHaveValue("");
  await editorSection.screenshot({
    path: info.outputPath("editor-package.png"),
  });
  await limit.fill("0");
  await limit.focus();
  await expect(
    editorSection.getByText(
      "Enter a whole number from 1 to 10,000, or leave it empty.",
    ),
  ).toBeVisible();
  await editorSection.screenshot({
    path: info.outputPath("editor-package-error.png"),
  });
  await limit.fill("10");
  await editorSection.getByLabel("Ends at (UTC)").fill("");
  await expect(page.getByLabel("Draft offers")).toContainText(
    '"count_limit":10',
  );
  await expect(page.getByLabel("Draft offers")).not.toContainText('"ends_at"');
  await editorSection.screenshot({
    path: info.outputPath("editor-count-only.png"),
  });
  const type = editorSection.getByLabel("Offer type");
  await type.selectOption("shop");
  await expect(
    editorSection.getByLabel("Purchase limit (optional)"),
  ).toHaveValue("");
  await editorSection.screenshot({ path: info.outputPath("editor-shop.png") });
  await type.selectOption("account");
  await expect(
    editorSection.getByLabel("Purchase limit (optional)"),
  ).toHaveCount(0);
  await expect(
    editorSection.getByLabel("Show stock left from real inventory", {
      exact: true,
    }),
  ).toBeVisible();
  await editorSection.screenshot({
    path: info.outputPath("editor-account.png"),
  });
  await type.selectOption("news");
  await expect(
    editorSection.getByLabel("Purchase limit (optional)"),
  ).toHaveCount(0);
  await expect(editorSection.getByLabel(/stock left/)).toHaveCount(0);
  await editorSection.screenshot({ path: info.outputPath("editor-news.png") });
});

// Gaps between the stock checkbox's last label line, its hint and the next
// checkbox, measured from the rendered text so wrapped labels are covered.
async function hintGaps(page: Page) {
  return page.evaluate(() => {
    const hint = [
      ...document.querySelectorAll(".featured-promotion-editor .check-hint"),
    ].find((node) =>
      node.textContent.startsWith("Customers see how many are left"),
    );
    // Check renders <div><label class="catalog-check"/><p class="check-hint"/></div>.
    const label = hint?.previousElementSibling;
    const next = hint
      ?.closest("div")
      ?.nextElementSibling?.querySelector("label");
    if (!hint || !label || !next) throw new Error("Missing stock hint layout");
    const range = document.createRange();
    range.selectNodeContents(label);
    const lines = [...range.getClientRects()];
    const textBottom = Math.max(...lines.map((rect) => rect.bottom));
    const tops = new Set(lines.map((rect) => Math.round(rect.top)));
    const hintBox = hint.getBoundingClientRect();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(next);
    const nextTop = Math.min(
      ...[...nextRange.getClientRects()].map((rect) => rect.top),
    );
    return {
      textGap: hintBox.top - textBottom,
      nextGap: nextTop - hintBox.bottom,
      lines: tops.size,
    };
  });
}

for (const [width, scale] of [
  [1280, 1],
  [320, 1],
  [1280, 2],
  [320, 2],
] as const) {
  test(`stock hint stays with its checkbox at ${String(width)}px and ${String(scale * 100)}% text`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1400 });
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({ status: 200, json: { items: [], next: "" } }),
    );
    await page.goto(`${editor}/`);
    if (scale !== 1)
      await page.addStyleTag({
        content: `html{font-size:${String(scale * 100)}%}`,
      });
    const editorSection = page.getByRole("region", { name: "Featured offers" });
    const hint = editorSection.getByText(/Customers see how many are left/);
    await expect(hint).toBeVisible();
    const gaps = await hintGaps(page);
    await info.attach("hint-gaps", {
      body: JSON.stringify(gaps),
      contentType: "application/json",
    });
    if (width === 320 && scale === 2) expect(gaps.lines).toBeGreaterThan(1);
    // Spacing is in rem, so the bounds scale with the text size.
    expect(gaps.textGap).toBeGreaterThanOrEqual(2);
    expect(gaps.textGap).toBeLessThanOrEqual(12 * scale);
    expect(gaps.nextGap).toBeGreaterThanOrEqual(14 * scale);
    await hint.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(
        `editor-hint-${String(width)}-${String(scale * 100)}.png`,
      ),
    });
  });
}
