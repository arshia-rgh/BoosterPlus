import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { offerColumns, offerPriceProblems } from "./offer-price-layout";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// FEATURED207: the real game page with synthetic featured offers. The clock is
// controlled so relative end times and the urgent last day are deterministic.
let server: ViteDevServer;
let origin: string;
const NOW = Date.parse("2026-10-30T12:00:00Z");
const HOUR = 3_600_000;
const at = (ms: number) => new Date(NOW + ms).toISOString();

test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache: concurrent optimizers for other fixture roots
    // would otherwise reload this page mid-test.
    cacheDir: fileURLToPath(
      new URL("../../node_modules/.vite-featured-offers", import.meta.url),
    ),
    root: fileURLToPath(new URL("../fixtures/live-estimate", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing isolated preview address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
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
    ends_at: at(HOUR + 60_000),
    priority: 3,
    indicative: true,
    ...fields,
  };
}

async function isolate(page: Page, amount = "1185000") {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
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
        promotions: [
          offer({ remaining: 3, remaining_basis: "limit" }),
          offer({
            key: "shop_deal",
            title: "Diamond bundle with a long reviewed title that wraps",
            service: "shop",
            target: "shop",
            product_id: "00000000-0000-4000-8000-000000000001",
            quantity: 2,
            ends_at: at(9 * 24 * HOUR),
            remaining: 12,
            remaining_basis: "inventory",
            priority: 2,
            // #1038: a struck old price and a coupon line on a picked offer.
            original_minor: "1234599",
            amount_minor: amount,
            coupon_code: "SPRING",
          }),
          offer({
            key: "read",
            title: "Patch notes",
            service: "news",
            target: "news",
            article_slug: "patch",
            ends_at: at(3 * 24 * HOUR + HOUR),
            priority: 1,
          }),
        ],
        metrics: [],
      });
    if (path.endsWith("/accounts") || path.endsWith("/shop"))
      return send({ items: [], next: "" });
    return send({ code: "not_found" }, 404);
  });
}

// DESIGN §15.1 item 1, as changed by R-035 and P-2: featured offers are the
// shared plate cards with no "Featured" badge, champagne only on the price,
// and "N remaining" / "Ends in …" as muted mono metadata; the disclaimer is
// once under the row. 05 M5: no shine, no glow.
async function pseudoEffects(card: Locator) {
  return card.evaluate((element) =>
    ["::before", "::after"].map((pseudo) => {
      const style = getComputedStyle(element, pseudo);
      return { content: style.content, animation: style.animationName };
    }),
  );
}

for (const width of [320, 390, 1280]) {
  test(`featured offers show relative time and remaining counts at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: NOW });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends`);
    const section = page.getByRole("region", { name: "Featured offers" });
    const first = section.locator(".game-offer").first();
    await expect(first).toContainText("Ends in 1 hour");
    const meta = first.locator(".game-offer-meta");
    await expect(meta).toContainText("3 remaining");
    await expect(first.locator("time")).toHaveAttribute(
      "title",
      // The shared date format drops the current year (app/ui/format.ts).
      "30 Oct, 13:01 UTC",
    );
    await expect(section).toContainText("Ends in 1 week");
    await expect(section).toContainText("12 remaining");
    // Card #560: the hub's featured offers are Boosting, Shop and Accounts
    // only (canvas GameHub filters); a news offer is not shown there.
    await expect(section).not.toContainText("Patch notes");
    await expect(section).not.toContainText(/Featured until|at last check/);
    // R-035: no badge on any featured card; the note once, under the row.
    await expect(section.locator(".badge")).toHaveCount(0);
    await expect(
      section.getByText(
        "Not reserved. Price and availability are confirmed when you continue.",
      ),
    ).toHaveCount(1);
    const colors = await first.evaluate((card) => {
      const color = (selector: string) => {
        const node = card.querySelector(selector);
        return node ? getComputedStyle(node).color : null;
      };
      return {
        price: color(".game-money"),
        remaining: color(".game-offer-meta"),
        time: color(".game-offer-meta time"),
        body: getComputedStyle(card).color,
      };
    });
    const money = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--money)";
      document.body.append(probe);
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    expect(colors.price).toBe(money);
    expect(colors.remaining).not.toBe(money);
    expect(colors.time).not.toBe(money);
    // No sheen or glow pseudo-elements on featured cards.
    for (const effect of await pseudoEffects(first))
      expect(effect).toEqual({ content: "none", animation: "none" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: info.outputPath(`featured-${String(width)}.png`),
      fullPage: false,
    });
    await section.screenshot({
      path: info.outputPath(`featured-section-${String(width)}.png`),
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include('section[aria-labelledby="featured-offers-title"]')
          .analyze()
      ).violations,
    ).toEqual([]);
    // Crossing the hour boundary updates the label without a reload.
    // The page clock keeps running (under a minute so far): jumping 61 s
    // moves from "1 hour" (1 h 1 min at load) to just under one hour.
    await page.clock.fastForward(61_000);
    await expect(first).toContainText("Ends in 59 minutes");
  });
}

// #1038: an amount never breaks, the new price keeps the card's last line,
// and the old price is grey, at every width and with 200% text.
test("picked offers keep whole amounts and the price on the last line", async ({
  page,
}, info) => {
  await page.clock.install({ time: NOW });
  await isolate(page);
  for (const [width, text] of [
    [320, 100],
    [360, 100],
    [390, 100],
    [430, 100],
    [768, 100],
    [1024, 100],
    [1440, 100],
    [320, 200],
    [390, 200],
    // The narrowest cards at 200%: a 36rem row (two columns) and the
    // first four-column width.
    [608, 200],
    [768, 200],
    [1216, 200],
    [1440, 200],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/games/mobile-legends`);
    if (text !== 100)
      await page.addStyleTag({
        content: `html { font-size: ${String(text)}%; }`,
      });
    const section = page.getByRole("region", { name: "Featured offers" });
    await expect(section.locator(".game-offer")).toHaveCount(2);
    await expect(section).toContainText("SPRING");
    await section.screenshot({
      path: info.outputPath(
        `offer-prices-${String(width)}-${String(text)}.png`,
      ),
    });
    expect(
      await offerPriceProblems(page, "game"),
      `${String(width)} px, ${String(text)}%`,
    ).toEqual([]);
    // Columns as drawn at normal text; with enlarged text four, then two,
    // then one, as DESIGN §12 says (#1038).
    const drawn = width < 768 ? 2 : 4;
    const { columns, expected } = await offerColumns(
      page,
      ".game-offers",
      drawn,
    );
    expect(columns).toBe(expected);
    if (text === 100) expect(columns).toBe(drawn);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

// #1038, DESIGN §12: on the game page too, an amount wider than a
// full-width card breaks between currency and number, never inside the
// number, and is never cut off. (This fixture has no language routes; the
// homepage spec covers Russian's no-break space.)
test("an amount too wide for one column breaks only at the currency", async ({
  page,
}) => {
  await page.clock.install({ time: NOW });
  await isolate(page, "12345678999");
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(`${origin}/games/mobile-legends`);
  await expect(page.locator(".game-offer")).toHaveCount(2);
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  expect(await offerPriceProblems(page, "game", true)).toEqual([]);
  // It really is too wide: two lines, currency and number.
  const lines = await page
    .locator(".game-amount", { hasText: /123\D?456\D?789/ })
    .first()
    .evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return new Set(
        [...range.getClientRects()]
          .filter((rect) => rect.width > 0)
          .map((rect) => Math.round(rect.top)),
      ).size;
    });
  expect(lines).toBe(2);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("reduced motion keeps featured cards still, without sheen, glow or lift", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: NOW });
  await isolate(page);
  await page.goto(`${origin}/games/mobile-legends`);
  const first = page
    .getByRole("region", { name: "Featured offers" })
    .locator(".game-offer")
    .first();
  await expect(first).toContainText("3 remaining");
  for (const effect of await pseudoEffects(first))
    expect(effect).toEqual({ content: "none", animation: "none" });
  await first.hover();
  expect(await first.evaluate((card) => getComputedStyle(card).transform)).toBe(
    "none",
  );
});
