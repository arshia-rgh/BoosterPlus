import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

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
        `../../node_modules/.vite-payment-hosted-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/payment-hosted", import.meta.url)),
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
    throw new Error("Missing isolated address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const policy = {
  id: "policy",
  data: {
    method: "wallet",
    routes: [
      { code: "usdtbsc", label: "USDT on BNB Smart Chain", network: "bsc" },
    ],
    currencies: ["USD"],
    remedies: null,
    label: "Payment agreement",
    text: "Pay the agreed USD price on the secure payment page. Your order starts only after payment is verified.",
    fee_mode: "merchant",
    rate_mode: "fixed",
    window_minutes: 30,
  },
};
const consent = "I agree to the payment terms and to pay USD 50.00 this way.";
async function isolate(page: Page, mode = "ready") {
  const state = { posts: 0, unexpected: [] as string[], body: null as unknown };
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith("/session"))
      return route.fulfill({
        json: {
          portal: "customer",
          user: {
            id: "fixture",
            portal: "customer",
            email: "fixture@example.invalid",
            display_name: "Fixture",
            role: "customer",
            staff_alias: "",
            suspended: false,
            mfa_enabled: false,
            notify_updates: false,
          },
          csrf_token: "x".repeat(64),
          google_enabled: false,
          google_linked: false,
          mfa_required: false,
          capabilities: ["account"],
          terms_version: "fixture",
          terms_url: "/terms",
        },
      });
    if (req.method() !== "GET") {
      state.posts++;
      state.body = req.postDataJSON();
      return route.fulfill({
        status: 503,
        json: { code: "payments_unavailable" },
      });
    }
    if (path.endsWith("/wallet/balance"))
      return route.fulfill({
        json: { available_minor: "12000", held_minor: "0", frozen: false },
      });
    if (path.endsWith("/wallet-funding"))
      return route.fulfill({
        json: {
          shortfall_minor: "0",
          frozen: false,
          contract_id: "contract",
          policy_id: "policy",
          category: "boosting",
          total_minor: "5000",
          cash_minor: "5000",
          promo_minor: "0",
          eligible_promo_minor: "0",
          wallet_version: 1,
          funding_token: "reviewed-funding",
          expires_at: new Date(Date.now() + 600000).toISOString(),
          sufficient: true,
        },
      });
    // The paid Payment tab also lists refunds; these orders have none.
    if (path.endsWith("/refunds"))
      return route.fulfill({ json: { transfers: [] } });
    if (!path.endsWith("/payments")) {
      state.unexpected.push(path);
      return route.fulfill({ status: 404, json: { code: "unexpected_read" } });
    }
    if (mode === "error")
      return route.fulfill({
        status: 503,
        json: { code: "payments_unavailable" },
      });
    const attempt = {
      id: "attempt",
      order_id: "fixture-checkout",
      native_checkout: false,
      instruction_status: "not_applicable",
      deposit: null,
      state:
        mode === "recovery"
          ? "awaiting_payment"
          : mode === "paid"
            ? "settled"
            : mode === "creating"
              ? "creating"
              : "awaiting_payment",
      issue: "",
      currency: "USD",
      amount_minor: "5000",
      route: { selection: "provider", code: "", network: "", label: "" },
      policy,
      checkout_url:
        mode === "waiting" ? "https://nowpayments.io/payment/?iid=123" : "",
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 1800000).toISOString(),
    };
    return route.fulfill({
      json: {
        server_time: new Date().toISOString(),
        enabled: mode !== "paused",
        policy,
        attempts: ["ready", "paused"].includes(mode) ? [] : [attempt],
        receipts:
          mode === "paid"
            ? [
                {
                  id: "receipt",
                  state: "confirmed",
                  currency: "usdtbsc",
                  network: "bsc",
                  amount: "50",
                  allocated_currency: "USD",
                  allocated_minor: "5000",
                  created_at: new Date().toISOString(),
                },
              ]
            : [],
      },
    });
  });
  return state;
}
for (const width of [390, 1440]) {
  for (const mode of [
    "ready",
    "creating",
    "recovery",
    "waiting",
    "paid",
    "error",
    "paused",
  ]) {
    test(`hosted ${mode} at ${String(width)}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 960 });
      const state = await isolate(page, mode);
      await page.goto(origin);
      // Unpaid orders show the pay card; anything already attempted or paid
      // shows the payment summary. A failed read has no heading of its own.
      if (mode === "error")
        await expect(
          page.getByRole("region", { name: "Payment", exact: true }),
        ).toBeVisible();
      else
        await expect(
          page.getByRole("heading", {
            // Card #566: the pay card is "Price details", a receipt is
            // "Payment recorded"; anything else keeps "Payment".
            name:
              mode === "ready" || mode === "paused"
                ? "Price details"
                : mode === "paid"
                  ? "Payment recorded"
                  : "Payment",
            exact: true,
          }),
        ).toBeVisible();
      if (mode === "ready") {
        // 04 §9.2: Amount due, then Wallet and After payment rows in the
        // "Pay from your wallet" group (no separate heading).
        await expect(
          page.getByRole("region", { name: "Pay from your wallet" }),
        ).toBeVisible();
        await expect(
          page.getByRole("region", { name: "Price details", exact: true }),
        ).toContainText("Amount dueUSD 50.00");
        const split = page.locator(".order-pay-split");
        await expect(split).toContainText("Available cashUSD 120.00");
        await expect(split).toContainText("Spending creditUSD 0.00");
        await expect(split).toContainText("After paymentUSD 70.00 cash");
        // Pay stays pressable; without the tick it names the box and sends nothing.
        await page
          .getByRole("button", { name: "Pay USD 50.00", exact: true })
          .click();
        await expect(
          page.getByText("Tick this to agree before paying."),
        ).toBeVisible();
        await page.getByLabel(consent).check();
        await expect(
          page.getByRole("button", { name: "Pay USD 50.00", exact: true }),
        ).toBeEnabled();
      } else if (mode === "error") {
        await expect(
          page.getByText("We couldn't load your payment."),
        ).toBeVisible();
        await expect(
          page.getByRole("button", { name: "Try again", exact: true }),
        ).toBeVisible();
      } else if (mode === "paused")
        await expect(
          page.getByText("Payments are paused.", { exact: false }),
        ).toBeVisible();
      else {
        await expect(
          page.getByRole("heading", { name: "Earlier crypto checkout" }),
        ).toBeVisible();
        await expect(page.locator('a[href*="nowpayments.io"]')).toHaveCount(0);
        if (mode === "paid")
          await expect(
            page
              .getByRole("article", { name: "Payment recorded" })
              .locator("td .money"),
          ).toHaveText("USD 50.00");
      }
      await expect(
        page.getByText("Payment asset", { exact: true }),
      ).toHaveCount(0);
      expect(
        (await new AxeBuilder({ page }).include("main").analyze()).violations,
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(`${mode}-${String(width)}.png`),
        fullPage: true,
      });
      expect(state.posts).toBe(0);
      expect(state.unexpected).toEqual([]);
    });
  }
  test(`admin payout choices are separate at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 960 });
    await isolate(page);
    await page.goto(`${origin}/?policy`);
    // Checkout settings live in a collapsed group of the policy editor.
    await page.getByText("Review windows and checkout").click();
    await expect(
      page.getByLabel("Use these terms for wallet purchases"),
    ).toBeVisible();
    await expect(page.getByLabel("Processing fees paid by")).toHaveCount(0);
    await expect(page.getByLabel("Find a coin or network")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Preview saved payment policy" })
      .click();
    await expect(page.locator(".payment-policy-preview")).not.toContainText(
      "Supported assets",
    );
    await expect(page.locator(".payment-policy-preview")).not.toContainText(
      "usdtbsc",
    );
    await page.screenshot({
      path: info.outputPath(`preview-${String(width)}.png`),
      fullPage: true,
    });
    expect(
      (await new AxeBuilder({ page }).include("main").analyze()).violations,
    ).toEqual([]);
  });
}
for (const kind of ["custom", "package", "account", "shop"]) {
  test(`${kind} submits no coin or minimum request`, async ({ page }) => {
    const state = await isolate(page);
    await page.goto(`${origin}/?kind=${kind}`);
    await page.getByLabel(consent).check();
    await page
      .getByRole("button", { name: "Pay USD 50.00", exact: true })
      .click();
    await expect.poll(() => state.posts).toBe(1);
    expect(state.body).toEqual({
      contract_id: "contract",
      policy_id: "policy",
      accept_policy: true,
      wallet: true,
      funding_token: "reviewed-funding",
    });
    expect(state.unexpected).toEqual([]);
    // Paying again needs a fresh tick; pressing Pay sends nothing more.
    await page
      .getByRole("button", { name: "Pay USD 50.00", exact: true })
      .click();
    await expect(
      page.getByText("Tick this to agree before paying."),
    ).toBeVisible();
    expect(state.posts).toBe(1);
  });
}
