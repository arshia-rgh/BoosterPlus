import { expect, test, type Page, type Locator } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import prepared from "../fixtures/mlbb-catalog/configuration.json" with { type: "json" };

let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-live-estimate-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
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

async function bounds(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Missing layout element");
  return box;
}
async function gutterLayout(page: Page) {
  return page.evaluate(() => {
    const content = document.querySelector(".game-local-content");
    const faq = document.querySelector(".game-faq");
    if (!content || !faq) throw new Error("Missing content or FAQ");
    return {
      content:
        content.getBoundingClientRect().x +
        parseFloat(getComputedStyle(content).paddingLeft),
      faq:
        faq.getBoundingClientRect().x +
        parseFloat(getComputedStyle(faq).paddingLeft),
      width: document.documentElement.scrollWidth,
    };
  });
}
/**
 * The form's own step button. The selection bar repeats the same action
 * (04 §5.2: the summary carries "Continue"), so a bare name is ambiguous.
 */
function stepButton(page: Page, name: string) {
  return page
    .locator(".configuration-actions")
    .getByRole("button", { name, exact: true });
}
async function isolate(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const send = (json: unknown, status = 200) =>
      route.fulfill({ status, json });
    if (request.method() === "GET" && path.endsWith("/session"))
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
    if (request.method() === "GET" && path.endsWith("/discovery"))
      return send({
        game_id: "synthetic-game",
        release_id: "ui149",
        capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
          service,
          state: "active",
          description: "Isolated fixture",
          reason: "",
        })),
        promotions: [],
        metrics: [],
      });
    if (
      request.method() === "GET" &&
      (path.endsWith("/accounts") || path.endsWith("/shop"))
    )
      return send({ items: [], next: "" });
    if (
      request.method() === "POST" &&
      /\/(estimate|discount|validate)$/.test(path)
    ) {
      const input = request.postDataJSON() as {
        answers: Record<string, unknown>;
        code?: string;
        stage?: string;
      };
      if (path.endsWith("/validate"))
        return send({ answers: input.answers, issues: [] });
      if (input.code === "ERROR") return send({ code: "internal_error" }, 503);
      if (
        input.code === "EXPIRED" ||
        (input.code === "W".repeat(40) && input.stage === "order")
      )
        return send(
          {
            code: "catalog_invalid",
            issues: [{ path: "coupon", message: "This code is unavailable." }],
          },
          422,
        );
      const base =
        Array.isArray(input.answers.heroes) && input.answers.heroes.length
          ? "3000"
          : "2500";
      const smallerCode = input.code === "SMALL";
      const largerCode = input.code === "W".repeat(40);
      const amount = smallerCode ? "2000" : largerCode ? "1500" : base;
      return send({
        release_id: "ui149",
        version: 1,
        evaluator: "pricing-v1",
        expires_at: new Date(Date.now() + 900000).toISOString(),
        outcome: input.code === "MANUAL" ? "manual_review" : "estimated",
        currency: "USD",
        amount_minor: amount,
        answers: input.answers,
        lines: [
          {
            key: "demo",
            label: "Synthetic review amount",
            amount_minor: amount,
          },
        ],
        issues: [],
        ...(smallerCode
          ? {
              coupon_outcome: "discount_better",
              original_minor: "2500",
              sale: { percent_off: 20, amount_off_minor: "500", token: "sale" },
            }
          : largerCode
            ? { coupon_outcome: "applied" }
            : {}),
      });
    }
    return send({ code: "not_found" }, 404);
  });
}

for (const width of [320, 390, 820, 1440]) {
  test(`boost coupon feedback follows the checked code through review at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/boosting/custom`);
    await page.getByText("Add a coupon", { exact: true }).click();
    const coupon = page.getByRole("textbox", { name: "Coupon code" });
    await coupon.fill("EXPIRED");
    const disclosure = page.locator(".configuration-coupon");
    await disclosure.locator(".disclosure-trigger").click();
    await expect(disclosure.locator(".disclosure-trigger")).toContainText(
      "EXPIRED",
    );
    await expect(disclosure).toHaveAttribute("data-open", "");
    await expect(coupon).toHaveAccessibleDescription(
      /This code is unavailable/,
    );
    await expect(coupon).toHaveAttribute("aria-invalid", "true");
    await stepButton(page, "Continue").click();
    await expect(
      page.getByRole("link", { name: /This code is unavailable/ }),
    ).toBeVisible();
    await expect(coupon).toBeFocused();
    await coupon.fill("SMALL");
    await expect(coupon).not.toHaveAccessibleDescription(/unavailable/);
    await expect(page.getByText(/SMALL wasn’t used/)).toBeVisible();
    const price = page.getByRole("complementary", {
      name: "Selection summary",
    });
    await expect(price).toContainText("USD 20.00");
    const long = "W".repeat(40);
    await coupon.fill(long);
    await expect(page.getByText(/SMALL wasn’t used/)).toHaveCount(0);
    const outcome = page.locator(".coupon-outcome");
    await expect(outcome).toContainText(long);
    await expect(price).toContainText("USD 15.00");
    await expect(coupon).toBeFocused();
    await outcome.scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({
      path: info.outputPath(`coupon-${String(width)}.png`),
    });
    await stepButton(page, "Continue").click();
    await expect(coupon).toHaveCount(0);
    await expect(outcome).toContainText(long);
    await expect(price).toContainText("USD 15.00");
    await stepButton(page, "Review order").click();
    await expect(coupon).toBeFocused();
    await expect(coupon).toHaveValue(long);
    await expect(coupon).toHaveAccessibleDescription(
      /This code is unavailable/,
    );
    await expect(outcome).toHaveCount(0);
    await coupon.fill("");
    await expect(price).toContainText("USD 25.00");
  });
}

for (const width of [320, 390, 768, 1280]) {
  test(`live price stays stable and details stay accessible at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/boosting/custom`);
    const card = page.getByRole("complementary", { name: "Selection summary" });
    const price = card.getByRole("region", { name: "Price estimate" });
    await expect(price).toContainText("USD 25.00");
    await page.getByText("Add a coupon", { exact: true }).click();
    const coupon = page.getByRole("textbox", { name: "Coupon code" });
    await coupon.fill("ERROR");
    // Below 1024 the summary is the fixed phone action bar, one height in
    // every estimate state (DESIGN §7.5 `--actionbar-h`). From 1024 it is the
    // sticky aside of its own column: the failure state adds "Try again"
    // below the step's Continue (04 §5.2 "States"), so there the step's
    // action and the aside's top must hold still instead of its height.
    const bar = width < 1024;
    const step = card.getByRole("button", { name: "Continue", exact: true });
    const before = await bounds(card);
    const stepBefore = await bounds(step);
    const scroll = await page.evaluate(() => scrollY);
    await expect(price).toContainText("couldn’t calculate an estimate");
    await expect(coupon).toBeFocused();
    await expect(price).not.toContainText("USD 25.00");
    await expect(
      card.getByRole("button", { name: "Try again" }),
    ).toBeAttached();
    const error = await bounds(card);
    expect(before).not.toBeNull();
    expect(error).not.toBeNull();
    if (bar)
      expect(Math.abs(error.height - before.height)).toBeLessThanOrEqual(2);
    else {
      expect(Math.abs(error.y - before.y)).toBeLessThanOrEqual(2);
      expect(
        Math.abs((await bounds(step)).y - stepBefore.y),
      ).toBeLessThanOrEqual(2);
    }
    expect(
      Math.abs((await page.evaluate(() => scrollY)) - scroll),
    ).toBeLessThanOrEqual(2);
    if (width <= 768) expect(error.height).toBeLessThanOrEqual(250);
    await page.screenshot({
      path: info.outputPath(`error-${String(width)}.png`),
    });
    await coupon.fill("MANUAL");
    await expect(price).toContainText("manual price review");
    expect(
      Math.abs((await bounds(card)).height - before.height),
    ).toBeLessThanOrEqual(2);
    await coupon.fill("");
    await expect(price).toContainText("USD 25.00");
    expect(
      Math.abs((await bounds(card)).height - before.height),
    ).toBeLessThanOrEqual(2);
    // 04 §5.2 "390": below 1024 tapping the estimate opens the summary sheet;
    // the "Price & selections" button is visually hidden there.
    const trigger = bar
      ? card.locator(".selection-bar-estimate")
      : card.getByRole("button", { name: "Price & selections" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Price & selections" });
    await expect(dialog).toBeVisible();
    const close = dialog.getByRole("button", { name: "Close details" });
    await expect(close).toBeFocused();
    await expect(dialog).toContainText(
      "Your provisional estimate is shown here",
    );
    await expect(dialog).not.toContainText(
      "Choose your goal to see an estimate",
    );
    await dialog.getByText("Price breakdown", { exact: true }).click();
    await expect(dialog.getByText(/Synthetic review amount/)).toBeVisible();
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(() => !!document.activeElement?.closest("dialog")),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`details-${String(width)}.png`),
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await close.click();
    await expect(trigger).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const layout = await gutterLayout(page);
    expect(Math.abs(layout.content - layout.faq)).toBeLessThanOrEqual(1);
    await info.attach("layout", {
      body: JSON.stringify({ before, error, scroll, layout }),
      contentType: "application/json",
    });
  });
}

test("shared accounts, shop and package gutters match their game FAQ", async ({
  page,
}) => {
  await isolate(page);
  const pack = prepared.configuration.packages[0];
  if (!pack) throw new Error("Missing package fixture");
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const suffix of [
      "?service=accounts",
      "?service=shop",
      `/packages/${pack.key}`,
    ]) {
      await page.goto(`${origin}/games/mobile-legends${suffix}`);
      await expect(page.locator(".game-faq")).toBeVisible();
      const layout = await gutterLayout(page);
      expect(Math.abs(layout.content - layout.faq)).toBeLessThanOrEqual(1);
      expect(layout.width).toBeLessThanOrEqual(width);
    }
  }
});
