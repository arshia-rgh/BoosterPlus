import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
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

async function isolate(page: Page) {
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

for (const width of [320, 390, 1280]) {
  test(`featured offers shine with relative time and remaining counts at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: NOW });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends`);
    const section = page.getByRole("region", {
      name: "Featured for your game",
    });
    const first = section.locator(".featured-offer").first();
    await expect(first).toContainText("Ends in 1 hour");
    await expect(first.getByText("3 remaining")).toHaveClass(
      /featured-chip-urgent/,
    );
    await expect(first.locator("time")).toHaveAttribute(
      "title",
      "30 Oct 2026, 13:01 UTC",
    );
    await expect(section).toContainText("Ends in 1 week");
    await expect(section).toContainText("12 remaining");
    await expect(section).toContainText("Featured for 3 more days");
    await expect(section).not.toContainText(/Featured until|at last check/);
    // The sheen runs on priced cards only, using compositor-friendly properties.
    const sheen = await first.evaluate(
      (card) => getComputedStyle(card, "::before").animationName,
    );
    expect(sheen).toBe("featured-sheen");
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
      (await new AxeBuilder({ page }).include(".featured-offers").analyze())
        .violations,
    ).toEqual([]);
    // Crossing the hour boundary updates the label without a reload.
    // The page clock keeps running (under a minute so far): jumping 61 s
    // moves from "1 hour" (1 h 1 min at load) to just under one hour.
    await page.clock.fastForward(61_000);
    await expect(first).toContainText("Ends in 59 minutes");
  });
}

test("reduced motion keeps a static glow without the sheen or lift", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: NOW });
  await isolate(page);
  await page.goto(`${origin}/games/mobile-legends`);
  const first = page.locator(".featured-offer").first();
  await expect(first).toContainText("3 remaining");
  const style = await first.evaluate((card) => ({
    sheen: getComputedStyle(card, "::before").display,
    glow: getComputedStyle(card, "::after").animationName,
    glowOpacity: getComputedStyle(card, "::after").opacity,
  }));
  expect(style).toEqual({ sheen: "none", glow: "none", glowOpacity: "0.6" });
  await first.hover();
  expect(await first.evaluate((card) => getComputedStyle(card).transform)).toBe(
    "none",
  );
});
