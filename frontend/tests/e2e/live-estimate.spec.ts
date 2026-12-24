import { expect, test, type Page, type Locator } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { customerSession } from "../fixtures/supplier-shop/data";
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
/**
 * The content column's start edge against the game FAQ's, or, where the page
 * has no FAQ, against its own h1 (the section's rail, DESIGN §4.4). Card
 * #560: a detail page's own section carries the container, so the content
 * column is the local content's first box.
 */
async function gutterLayout(page: Page) {
  return page.evaluate(() => {
    const content = document.querySelector(".game-local-content > *");
    const faq =
      document.querySelector(".game-faq") ?? document.querySelector("main h1");
    if (!content || !faq) throw new Error("Missing content or rail");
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
 * R-061, R-062 (D2): the step's action is in the selection summary: the
 * card's button from 1440 px, the 64 px bar's button below that. One is
 * shown.
 */
function stepButton(page: Page, name: string) {
  return page
    .locator(".selection-card-continue, .selection-bar-continue")
    .filter({ hasText: new RegExp(`^${name}$`), visible: true });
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
    await expect(page).not.toHaveURL(/step=details/);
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
    // The goal step hands over to Details; the coupon field stays on Goal.
    await expect(page).toHaveURL(/step=details/);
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

for (const height of [800, 450]) {
  test(`SIMPLE234 enlarged boost review keeps its buttons reachable at 320 by ${String(height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height });
    await isolate(page);
    await page.route("**/customer/session", (route) =>
      route.fulfill({ json: customerSession }),
    );
    await page.goto(`${origin}/games/mobile-legends/boosting/custom`);
    await stepButton(page, "Continue").click();
    await expect(page).toHaveURL(/step=details/);
    await stepButton(page, "Review order").click();
    const review = page.locator("dialog.purchase-review[open]");
    await expect(review).toBeVisible();
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    // D8: below 768 the header scrolls away with the body and only the pay
    // footer stays, so the body always has at least half the viewport.
    await expect(review.locator(".form-dialog-head")).not.toHaveCSS(
      "position",
      "sticky",
    );
    const foot = review.locator(".form-dialog-foot");
    const send = foot.getByRole("button", { name: "Request a quote" });
    await expect(send).toBeVisible();
    if (height < 600) {
      // D16: below 600 px tall the footer scrolls with the sheet too.
      await expect(foot).toHaveCSS("position", "static");
    } else {
      await expect(foot).toHaveCSS("position", "sticky");
      expect((await bounds(foot)).height).toBeLessThanOrEqual(height / 2);
    }
    // D16 (WCAG 2.4.11): nothing covers the focused checkbox.
    await send.click();
    const consent = review.getByRole("checkbox");
    await expect(consent).toBeFocused();
    await expect(consent).toBeInViewport();
    expect(
      await consent.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return (
          document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          ) === node
        );
      }),
    ).toBe(true);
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
    // R-061, R-062 (D2): below 1440 the estimate and the step's Continue are
    // the 64 px bar, one height in every estimate state (R-045). From 1440
    // the summary card is sticky beside the form: the failure state adds "Try
    // again" below the step's Continue (04 §5.2 "States"), so there the
    // step's action and the card's top must hold still instead.
    const bar = width < 1440;
    const step = stepButton(page, "Continue");
    const frame = bar ? page.locator(".selection-bar") : card;
    const before = await bounds(frame);
    const stepBefore = await bounds(step);
    const scroll = await page.evaluate(() => scrollY);
    await expect(price).toContainText("couldn’t calculate an estimate");
    await expect(coupon).toBeFocused();
    await expect(price).not.toContainText("USD 25.00");
    await expect(
      card.getByRole("button", { name: "Try again" }),
    ).toBeAttached();
    const error = await bounds(frame);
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
    if (bar)
      expect(
        Math.abs((await bounds(frame)).height - before.height),
      ).toBeLessThanOrEqual(2);
    await coupon.fill("");
    await expect(price).toContainText("USD 25.00");
    if (bar)
      expect(
        Math.abs((await bounds(frame)).height - before.height),
      ).toBeLessThanOrEqual(2);
    // R-061: there is no "Price & selections" sheet. The card itself holds
    // the price breakdown and the selections, as disclosures; the bar only
    // repeats the estimate for sight.
    await expect(
      page.getByRole("button", { name: "Price & selections" }),
    ).toHaveCount(0);
    const barEstimate = page.locator(".selection-bar-estimate");
    if (bar) {
      await expect(barEstimate).toBeVisible();
      await expect(barEstimate).toHaveAttribute("aria-hidden", "true");
    } else await expect(barEstimate).toBeHidden();
    await expect(card).toContainText("Our team confirms the final price.");
    const breakdown = card.getByRole("button", { name: "Price breakdown" });
    await breakdown.focus();
    await page.keyboard.press("Enter");
    await expect(breakdown).toHaveAttribute("aria-expanded", "true");
    await expect(card.getByText(/Synthetic review amount/)).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`details-${String(width)}.png`),
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.keyboard.press("Enter");
    await expect(breakdown).toHaveAttribute("aria-expanded", "false");
    await expect(breakdown).toBeFocused();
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
    // D8: the accounts and shop sections are paths of their own. F-05
    // (round 23): the FAQ shows where the catalog has entries for that
    // page's service; cards #560 and #562: on the hub, the boosting list
    // and the accounts list, so a package (a detail page) has none. All
    // three align with their own h1.
    for (const suffix of ["/accounts", "/shop", `/packages/${pack.key}`]) {
      await page.goto(`${origin}/games/mobile-legends${suffix}`);
      await expect(page.locator(".game-faq")).toHaveCount(
        suffix === "/accounts" ? 1 : 0,
      );
      const layout = await gutterLayout(page);
      expect(Math.abs(layout.content - layout.faq)).toBeLessThanOrEqual(1);
      expect(layout.width).toBeLessThanOrEqual(width);
    }
  }
});
