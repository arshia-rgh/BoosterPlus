import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { emptyRemedies, remedyLabels } from "../../app/payments/model";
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
        `../../node_modules/.vite-checkout-preparation-${process.env.TEST_WORKER_INDEX ?? "0"}`,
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
    throw new Error("Missing fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
const policy = {
  id: "policy",
  data: {
    method: "wallet",
    label: "PLAYORA crypto payments and service protection — hosted checkout",
    text: "Pay your agreed USD price through secure checkout. Your accepted order and refund protections remain unchanged. This full policy remains available to read before accepting payment.",
    currencies: ["USD"],
    routes: [],
    fee_mode: "merchant",
    rate_mode: "fixed",
    window_minutes: 30,
    remedies: {
      ...emptyRemedies,
      ...Object.fromEntries(
        remedyLabels.map(([key]) => [
          key,
          "Your accepted order protections remain unchanged.",
        ]),
      ),
      dispute_hours: 8760,
      appeal_hours: 720,
      max_appeals: 3,
    },
  },
};
async function fixture(page: Page, initial = "review") {
  const state = {
    mode: initial,
    posts: 0,
    gets: 0,
    departures: 0,
    failCreate: false,
    fundingReviews: 0,
  };
  await page.route("https://nowpayments.io/**", async (route) => {
    state.departures++;
    await route.fulfill({
      contentType: "text/html",
      body: "<h1>Synthetic payment page</h1>",
    });
  });
  const attempt = () => ({
    id: "attempt",
    order_id: "fixture-checkout",
    native_checkout: false,
    instruction_status: "not_applicable",
    deposit: null,
    state: state.mode === "ready" ? "awaiting_payment" : state.mode,
    issue: state.mode === "uncertain" ? "invoice_uncertain" : "",
    currency: "USD",
    amount_minor: "5000",
    route:
      state.mode === "settled"
        ? {
            selection: "wallet",
            code: "usd",
            network: "wallet",
            label: "PLAYORA wallet",
          }
        : { selection: "provider", code: "", network: "", label: "" },
    policy,
    checkout_url:
      state.mode === "ready" ? "https://nowpayments.io/payment/?iid=123" : "",
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 1800000).toISOString(),
  });
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    if (request.url().endsWith("/session"))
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
    if (request.method() === "POST") {
      expect(new URL(request.url()).pathname).toBe(
        "/api/v1/orders/fixture-checkout/checkout",
      );
      state.posts++;
      expect(request.postDataJSON()).toEqual({
        contract_id: "contract",
        policy_id: "policy",
        accept_policy: true,
        wallet: true,
        // Always the latest reviewed split: a failed debit retires its token.
        funding_token: "funding-" + String(state.fundingReviews),
      });
      if (state.failCreate)
        return route.fulfill({
          status: 503,
          json: { code: "payments_unavailable" },
        });
      state.mode = "settled";
      return route.fulfill({ json: attempt() });
    }
    if (new URL(request.url()).pathname === "/api/v1/wallet/balance")
      return route.fulfill({
        json: { available_minor: "8000", held_minor: "0", frozen: false },
      });
    if (
      new URL(request.url()).pathname ===
      "/api/v1/orders/fixture-checkout/wallet-funding"
    ) {
      expect(new URL(request.url()).searchParams.get("contract_id")).toBe(
        "contract",
      );
      state.fundingReviews++;
      return route.fulfill({
        json: {
          shortfall_minor: "0",
          frozen: false,
          contract_id: "contract",
          policy_id: "policy",
          category: "boosting",
          total_minor: "5000",
          cash_minor: "3000",
          promo_minor: "2000",
          eligible_promo_minor: "2000",
          wallet_version: state.fundingReviews,
          funding_token: "funding-" + String(state.fundingReviews),
          expires_at: new Date(Date.now() + 600000).toISOString(),
          sufficient: true,
        },
      });
    }
    // After paying, the Payment tab also lists refunds; this order has none.
    if (
      new URL(request.url()).pathname ===
      "/api/v1/orders/fixture-checkout/refunds"
    )
      return route.fulfill({ json: { transfers: [] } });
    expect([
      "/api/v1/orders/fixture-checkout/payments",
      "/api/v1/admin/orders/fixture-checkout/payments",
    ]).toContain(new URL(request.url()).pathname);
    state.gets++;
    if (state.mode === "error")
      return route.fulfill({
        status: 503,
        json: { code: "payments_unavailable" },
      });
    return route.fulfill({
      json: {
        server_time: new Date().toISOString(),
        enabled: state.mode !== "paused",
        policy,
        attempts: ["review", "paused"].includes(state.mode) ? [] : [attempt()],
        receipts: [],
      },
    });
  });
  return state;
}
async function checkLayout(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}
for (const width of [320, 390, 1440]) {
  test(`wallet review and payment at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 940 });
    const state = await fixture(page);
    await page.goto(origin);
    const pay = page.getByRole("button", {
      name: "Pay USD 50.00",
      exact: true,
    });
    const split = page.locator(".order-pay-split");
    // Card #566: cash and credit are rows of their own.
    await expect(split).toContainText("Available cashUSD 80.00");
    await expect(split).toContainText("Spending creditUSD 20.00");
    await expect(split).toContainText("Credit used firstUSD 20.00");
    await expect(split).toContainText(
      "After paymentUSD 50.00 cash · USD 0.00 credit",
    );
    // Pay stays pressable; without the tick it names the box and sends nothing.
    await pay.click();
    await expect(
      page.getByText("Tick this to agree before paying."),
    ).toBeVisible();
    expect(state.posts).toBe(0);
    // The policy being accepted sits in the consent box, never closed away.
    const terms = page.getByRole("region", {
      name: policy.data.label,
      exact: true,
    });
    await expect(terms).toBeVisible();
    await expect(
      terms.getByText(policy.data.text, { exact: true }),
    ).toBeAttached();
    await checkLayout(page);
    await page.screenshot({
      path: info.outputPath("wallet-review.png"),
      fullPage: true,
    });
    await page.getByRole("checkbox").check();
    await pay.click();
    // The fixture records the wallet debit without a receipt yet.
    await expect(
      page.getByRole("heading", { name: "Payment", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("We're checking your payment. This takes a moment."),
    ).toBeVisible();
    expect(state.posts).toBe(1);
    expect(state.departures).toBe(0);
  });
}
test("failed debit requires review before retrying", async ({ page }) => {
  const state = await fixture(page);
  state.failCreate = true;
  await page.goto(origin);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Pay USD/ }).click();
  // FLOW231: Pay stays pressable; the failed debit clears the consent tick,
  // so pressing Pay again names the missing tick on the checkbox and sends
  // nothing.
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  const pay = page.getByRole("button", { name: /Pay USD/ });
  await expect(pay).toBeEnabled();
  await pay.click();
  await expect(
    page.getByText("Tick this to agree before paying."),
  ).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(state.posts).toBe(1);
  expect(state.departures).toBe(0);
  // The retry needs fresh consent and carries the newly reviewed token.
  await expect.poll(() => state.fundingReviews).toBeGreaterThan(1);
  state.failCreate = false;
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Pay USD/ }).click();
  // The fixture records the wallet debit without a receipt yet.
  await expect(
    page.getByRole("heading", { name: "Payment", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("We're checking your payment. This takes a moment."),
  ).toBeVisible();
  expect(state.posts).toBe(2);
});
