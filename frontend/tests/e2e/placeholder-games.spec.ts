import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache: concurrent optimizers for other fixture roots
    // would otherwise reload this page mid-test.
    cacheDir: fileURLToPath(
      new URL("../../node_modules/.vite-placeholder-games", import.meta.url),
    ),
    root: fileURLToPath(
      new URL("../fixtures/placeholder-games", import.meta.url),
    ),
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
    throw new Error("Missing fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
for (const width of [390, 1280])
  test(`placeholder games at ${String(width)}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({ status: 401, json: { code: "unauthorized" } }),
    );
    await page.goto(origin);
    // 04 §3: h1 "Games", live games first, then "Not open yet". R-037 /
    // card #560: a live game's row has one "Open" link to the game and a
    // chip link per active service but News, in the service order
    // Boosting · Shop · Accounts; games still to come are never links.
    await expect(
      page.getByRole("heading", { name: "Games", level: 1 }),
    ).toBeVisible();
    const live = page.getByRole("region", { name: "Live games" });
    await expect(live.locator(".game-row")).toHaveCount(1);
    const firstRow = live.locator(".game-row").first();
    await expect(
      firstRow.getByRole("link", { name: "Open Mobile Legends", exact: true }),
    ).toHaveAttribute("href", "/games/mobile-legends");
    await expect(firstRow.locator(".game-row-chips > a.game-chip")).toHaveText([
      /^Boosting/,
      /^Shop/,
      /^Accounts/,
    ]);
    await expect(live.getByRole("link")).toHaveCount(4);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const later = page.getByRole("region", { name: "Not open yet" });
    await expect(
      later.getByRole("heading", { name: "Not open yet", exact: true }),
    ).toBeVisible();
    await expect(later.getByRole("listitem")).toHaveCount(5);
    await expect(later.getByRole("link")).toHaveCount(0);
    await expect(later.locator(".game-row-chips")).toHaveCount(0);
    // The live row's four links are the only links on the page's content.
    await expect(page.getByRole("main").getByRole("link")).toHaveCount(4);
    await page.screenshot({
      path: info.outputPath(`lineup-${String(width)}.png`),
      fullPage: true,
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.goto(origin + "/games/dota-2");
    await expect(
      page.getByRole("heading", { name: "Dota 2", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Services are not available yet" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse all games" }),
    ).toBeVisible();
    await expect(page.getByText("Read customer reviews")).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: /at a glance/i }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Choose a service", { exact: true }),
    ).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`game-${String(width)}.png`),
      fullPage: true,
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    for (const section of ["/boosting", "/accounts", "/shop", "/news"]) {
      await page.goto(origin + "/games/dota-2" + section);
      await expect(
        page.getByRole("heading", { name: /is currently unavailable/ }),
      ).toBeVisible();
      await expect(page.locator(".game-service")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: /Buy|Pay|Reserve|Order/i }),
      ).toHaveCount(0);
    }
  });
