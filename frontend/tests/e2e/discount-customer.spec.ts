import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { expectAccountTextFits } from "./discount-card-bounds";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // A private dependency cache: specs running in parallel never re-optimise
    // each other's fixture.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-discount-customer-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(
      new URL("../fixtures/discount-customer", import.meta.url),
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
    throw new Error("Missing isolated address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const product = {
  id: "00000000-0000-4000-8000-0000000000cc",
  game_id: "game",
  game_slug: "mobile-legends",
  release_id: "00000000-0000-4000-8000-0000000000cd",
  version: 1,
  supplier_available: false,
  available: { pass: 20 },
  definition: {
    title: "Weekly Diamond Pass",
    description: "Seven days of daily diamonds.",
    category: "Diamonds",
    asset: "/catalog-assets/game-mlbb-1536.jpg",
    asset_alt: "Mobile Legends artwork",
    asset_source: "",
    reviewed: true,
    variants: [
      {
        key: "pass",
        label: "Global",
        region: "Global",
        platform: "Android and iOS",
        server: "Any server",
        currency: "USD",
        unit_amount_minor: "200",
        min_quantity: 1,
        max_quantity: 10,
        enabled: true,
      },
    ],
    recipient: [
      {
        key: "player_id",
        label: "Player ID",
        help: "Your in-game ID",
        required: true,
        max_length: 32,
      },
    ],
    policy: {
      delivery_min_hours: 1,
      delivery_max_hours: 24,
      reservation_minutes: 30,
      delivery_terms: "Delivered by staff after verified payment.",
      cancellation_terms: "Cancel before delivery starts.",
      refund_terms: "Refunds follow the published policy.",
      fees: "Fees included.",
      evidence_required: true,
      review_enabled: false,
      review_terms: "",
    },
  },
  prices: {
    pass: {
      currency: "USD",
      amount_minor: "170",
      original_minor: "200",
      discount: { percent_off: 15, amount_off_minor: "30", token: "d:t:1" },
    },
  },
  from: {
    currency: "USD",
    amount_minor: "170",
    original_minor: "200",
    discount: { percent_off: 15, amount_off_minor: "30", token: "d:t:1" },
  },
  max_percent_off: 15,
};
const figures = (base: string, total: string, net: string, coin: string) => ({
  buyer_total_minor: total,
  base_minor: base,
  buyer_fee_minor: String(Number(total) - Number(base)),
  seller_fee_minor: String(Number(base) - Number(net)),
  net_minor: net,
  net_amount: coin,
});
const preview = {
  percent: 10,
  percent_off: 10,
  now: figures("20000", "21000", "18000", "180.000000"),
  if_approved: figures("18000", "18900", "16200", "162.000000"),
  currency: "usdtbsc",
  network: "bsc",
  asset_label: "USDT on BNB Smart Chain (BEP20)",
  consent_text:
    "I agree to sell this account for USD 180.00 (buyers pay USD 189.00) and receive USD 162.00 (162.000000 USDT on BNB Smart Chain (BEP20)) after commission if PLAYORA approves.",
  preview_hash: "hash",
};
const sellerRequest = (view: string) => ({
  id: "00000000-0000-4000-8000-0000000000ee",
  version: 1,
  state: view === "live" ? "approved" : "pending",
  view,
  percent: 10,
  reservation_state: "none",
  consented_at: "2026-10-23T10:00:00Z",
  created_at: "2026-10-23T10:00:00Z",
  decided_at: "2026-10-23T12:00:00Z",
  expires_at: "2026-10-26T10:00:00Z",
  figures: { ...preview, preview_hash: "" },
});

async function isolate(page: Page, seller = "") {
  const unexpected: string[] = [];
  let removed = false;
  let previewAttempts = 0;
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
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
    if (path === `/api/v1/games/mobile-legends/shop/${product.id}`)
      return route.fulfill({ json: product });
    if (path === "/api/v1/games/mobile-legends/shop")
      return route.fulfill({
        json: {
          items: [
            product,
            {
              ...product,
              id: "mixed-shop",
              definition: {
                ...product.definition,
                title: "Mixed region pass options",
                // Item-specific art: cards show uploaded or item art, while
                // shared game key art becomes the amount tile (DESIGN §6.7).
                asset: "/catalog-assets/mlbb-mythic-climb.webp",
                variants: [
                  {
                    ...product.definition.variants[0],
                    key: "first",
                    unit_amount_minor: "1000",
                  },
                  {
                    ...product.definition.variants[0],
                    key: "second",
                    unit_amount_minor: "2000",
                  },
                ],
              },
              available: { first: 20, second: 20 },
              prices: {
                first: {
                  currency: "USD",
                  amount_minor: "900",
                  original_minor: "1000",
                  discount: {
                    percent_off: 10,
                    amount_off_minor: "100",
                    token: "first",
                  },
                },
                second: {
                  currency: "USD",
                  amount_minor: "800",
                  original_minor: "2000",
                  discount: {
                    percent_off: 60,
                    amount_off_minor: "1200",
                    token: "second",
                  },
                },
              },
            },
          ],
          next: "",
        },
      });
    if (path === "/api/v1/games/mobile-legends/shop/filters")
      return route.fulfill({
        json: { regions: ["Global"], categories: ["Diamonds"] },
      });
    if (path === "/api/v1/orders")
      return route.fulfill({
        json: {
          orders: [
            {
              id: "saved-order",
              version: 1,
              // H3: current orders carry their product name from the order's
              // own snapshot, so the list reads no catalog.
              title: "Rank boost",
              kind: "custom",
              state: "awaiting_payment",
              slug: "mobile-legends",
              service: "rank_boost",
              package: "",
              variant: "",
              game_name: "Mobile Legends",
              created_at: "2026-10-23T10:00:00Z",
              updated_at: "2026-10-23T10:00:00Z",
              accepted_price: {
                currency: "USD",
                amount_minor: "6375",
                original_minor: "7500",
                discount_percent_off: 15,
              },
            },
          ],
          next: "",
        },
      });
    if (path === `/api/v1/games/mobile-legends/shop/${product.id}/price`) {
      const quantity = Number(url.searchParams.get("quantity"));
      if (quantity === 7) await new Promise((done) => setTimeout(done, 4000));
      const original = 200 * quantity;
      const off = Math.ceil((original * 15) / 100);
      return route.fulfill({
        json: {
          variant: "pass",
          quantity,
          price: {
            currency: "USD",
            amount_minor: String(original - off),
            original_minor: String(original),
            discount: {
              percent_off: 15,
              amount_off_minor: String(off),
              token: "d:t:1",
            },
          },
          lines: [
            {
              key: "item",
              label: `${String(quantity)} × USD 2.00`,
              amount_minor: String(original),
            },
            {
              key: "discount",
              label: "Discount (15%)",
              amount_minor: `-${String(off)}`,
            },
          ],
        },
      });
    }
    if (path === "/api/v1/submissions/submission/discount/preview") {
      if (seller === "preview-error" && previewAttempts++ === 0)
        return route.fulfill({
          status: 503,
          json: { code: "temporarily_unavailable" },
        });
      return route.fulfill({ json: preview });
    }
    if (
      path.endsWith(
        "/seller-discounts/00000000-0000-4000-8000-0000000000ee/remove",
      )
    ) {
      removed = true;
      return route.fulfill({
        json: { ...sellerRequest("removed"), state: "removed" },
      });
    }
    if (path === "/api/v1/submissions/submission/discount")
      return route.fulfill({
        json: {
          eligible: true,
          listing_id: "listing",
          listing_state: seller === "reserved" ? "reserved" : "published",
          buyer_total_minor: "21000",
          base_minor: "20000",
          net_minor: "18000",
          net_amount: "180.000000",
          currency: "usdtbsc",
          network: "bsc",
          asset_label: "USDT on BNB Smart Chain (BEP20)",
          ...(["live", "live-pending", "reserved"].includes(seller) && !removed
            ? {
                live: sellerRequest("live"),
                buyer_total_minor: "18900",
                base_minor: "18000",
                net_minor: "16200",
                net_amount: "162.000000",
                original_buyer_total_minor: "21000",
                original_net_minor: "18000",
                original_net_amount: "180.000000",
              }
            : {}),
          ...(["pending", "live-pending", "reserved", "on-hold"].includes(
            seller,
          )
            ? {
                pending: {
                  ...sellerRequest(
                    ["reserved", "on-hold"].includes(seller)
                      ? "on_hold"
                      : "pending",
                  ),
                  id: "replacement",
                },
              }
            : {}),
          history: ["expired", "closed", "rejected"].includes(seller)
            ? [
                {
                  ...sellerRequest(seller),
                  decision_note:
                    "The current price already matches this account’s value.",
                },
              ]
            : [],
        },
      });
    if (path === "/api/v1/wallet/balance")
      return route.fulfill({
        json: { available_minor: "30000", held_minor: "0", frozen: false },
      });
    if (path.endsWith("/wallet-funding"))
      return route.fulfill({
        json: {
          shortfall_minor: "0",
          frozen: false,
          contract_id: "contract",
          policy_id: "policy",
          category: "boosting",
          total_minor: "6375",
          cash_minor: "6375",
          promo_minor: "0",
          eligible_promo_minor: "0",
          wallet_version: 1,
          funding_token: "reviewed-funding",
          expires_at: new Date(Date.now() + 600000).toISOString(),
          sufficient: true,
        },
      });
    if (path.endsWith("/payments"))
      return route.fulfill({
        json: {
          server_time: new Date().toISOString(),
          enabled: true,
          policy: {
            id: "policy",
            data: {
              method: "wallet",
              routes: [],
              currencies: ["USD"],
              remedies: null,
              label: "Payment agreement",
              text: "Pay the agreed USD price on the secure payment page.",
              fee_mode: "merchant",
              rate_mode: "fixed",
              window_minutes: 30,
            },
          },
          attempts: [],
          receipts: [],
        },
      });
    unexpected.push(req.method() + " " + path);
    return route.fulfill({ status: 404, json: { code: "unexpected" } });
  });
  return unexpected;
}

async function review(page: Page, name: string) {
  // Card #560: package cards are `.game-package` links in list items.
  // Card #561: shop tiles are `.shop-tile` list items.
  const tiles = ".immersive-card, .game-packages > li, .shop-tiles > li";
  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await page.locator(tiles).evaluateAll((cards) => {
        // Grid gaps per breakpoint (version 2 DESIGN.md §4.3, ab38fc79): 12
        // at xs and 16 at sm; from md (20, 24 from lg) keep a 19 px floor.
        const floor = innerWidth < 480 ? 12 : innerWidth < 768 ? 16 : 19;
        return cards.flatMap((card, index) => {
          // The package grid is drawn at 16 px at every width (DESIGN.md
          // §4.3, card #635; board GameBoosting.dc.html `.grid{gap:16px}`,
          // card #560), so its check keeps the per-breakpoint floor capped
          // at 16. Every other card keeps the version 2 floor.
          // The canvas Shop board draws its tiles 16 px apart from 768 and
          // 10 px apart on phones (shop-board.css, card #561).
          const gutter = card.matches(".game-packages > li")
            ? Math.min(floor, 16)
            : card.matches(".shop-tiles > li")
              ? innerWidth < 768
                ? 10
                : 16
              : floor;
          const box = card.getBoundingClientRect();
          const parent = card.parentElement?.getBoundingClientRect();
          const issues: string[] = [];
          const fallback = card.querySelector(
            ".account-image-placeholder > span:not(.account-placeholder-icon)",
          );
          const copy = card.querySelector(".immersive-copy");
          if (fallback && copy) {
            const bottom = fallback.getBoundingClientRect().bottom;
            if (
              [...copy.children].some(
                (child) => child.getBoundingClientRect().top < bottom + 8,
              )
            )
              issues.push(`Card ${String(index)} fallback overlaps its copy`);
          }
          if (
            parent &&
            (box.left < parent.left - 1 || box.right > parent.right + 1)
          )
            issues.push(`Card ${String(index)} exceeds its grid`);
          for (const next of cards
            .slice(index + 1)
            .filter((next) => next.parentElement === card.parentElement)) {
            const other = next.getBoundingClientRect();
            if (
              Math.abs(box.top - other.top) < 1 &&
              other.left - box.right < gutter - 0.5
            )
              issues.push(
                `Card ${String(index)} lacks its ${String(gutter)} px gutter`,
              );
          }
          return issues;
        });
      }),
    ).toEqual([]);
    expect(
      await page
        .locator(".ui-price-lines .ui-money")
        .evaluateAll((values) =>
          values.every(
            (value) =>
              getComputedStyle(value).whiteSpace === "nowrap" &&
              value.getClientRects().length === 1,
          ),
        ),
    ).toBe(true);
    for (const account of await page.locator(".account-card").all())
      await expectAccountTextFits(account);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: `.cache/discounts/customer-${name}-${String(width)}.png`,
      fullPage: true,
    });
  }
}

test("boost cards, service badge and estimate show server discounts", async ({
  page,
}) => {
  const unexpected = await isolate(page);
  await page.goto(origin + "/?view=boost");
  // P-2 / card #560: a package card is one whole-card link (.game-package).
  const card = page
    .locator(".game-package")
    .filter({ hasText: "Mythic Placement" });
  await expect(card.locator(".ui-price-range")).toContainText(
    "USD 40.50 – 72.00",
  );
  await expect(card.locator("s")).toContainText("USD 45.00 – 80.00");
  await expect(card.getByText("−10%", { exact: true })).toHaveCount(1);
  await expect(card.locator(".game-pill")).toHaveText("10% off");
  await expect(
    page
      .locator(".game-package")
      .filter({ hasText: "Star Pass Rush" })
      .locator("s"),
  ).toHaveCount(0);
  await expect(page.getByText("−15% on estimates")).toBeVisible();
  const estimate = page.getByRole("region", { name: "Estimate summary" });
  await expect(estimate).toContainText("USD 63.75");
  await expect(estimate).toContainText(
    "we keep it on any quote we send within 30 days",
  );
  // The breakdown is a Disclosure (DESIGN §6.5): its closed panel is not
  // rendered, so open it before checking that the price lines never wrap.
  const breakdown = page.getByRole("button", { name: "Price breakdown" });
  await breakdown.click();
  await expect(breakdown).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".ui-price-lines .ui-money").first()).toBeVisible();
  await review(page, "boost");
  expect(unexpected).toEqual([]);
});

test("package detail binds the reviewed discount and spells it out in options", async ({
  page,
}) => {
  await isolate(page);
  await page.goto(origin + "/games/mobile-legends/packages/mythic");
  // Card #560 (canvas Package): the variant is a select whose chosen
  // option names its discounted price; the price panel shows the discounted
  // price beside the original.
  const variant = page
    .getByRole("combobox", { name: "Package variant" })
    .locator("option:checked");
  await expect(variant).toContainText("Solo queue · 5 matches");
  await expect(variant).toContainText("USD 40.50");
  const price = page.locator(".game-buy-price");
  await expect(price).toContainText("USD 40.50");
  await expect(price).toContainText("USD 45.00");
  await expect(page.getByText("You save USD 4.50")).toBeVisible();
  await expect(page.getByText(/Discount ends/)).toBeVisible();
  await review(page, "package");
});

test("expired package discount requires a refreshed review and fresh consent", async ({
  page,
}) => {
  await isolate(page);
  await page.route("**/api/v1/me/order-requests/*", (route) =>
    route.fulfill({ json: { order_id: "" } }),
  );
  await page.route("**/api/v1/catalog/games/mobile-legends/validate", (route) =>
    route.fulfill({ json: { answers: {}, issues: [] } }),
  );
  const attempts: Array<{
    expected_amount: string;
    expected_discount: string;
    request_key: string;
  }> = [];
  await page.route("**/api/v1/orders", async (route) => {
    attempts.push(route.request().postDataJSON() as (typeof attempts)[number]);
    await route.fulfill({ status: 409, json: { code: "order_conflict" } });
  });
  await page.goto(origin + "/games/mobile-legends/packages/mythic");
  const check = page.getByRole("button", {
    name: "Review order",
  });
  const consent = page.getByLabel("I accept the order terms and this price.");
  const submit = page.getByRole("button", { name: "Continue to payment" });
  await check.click();
  await consent.check();
  await submit.click();
  const refresh = page.getByRole("button", {
    name: "Check again",
  });
  await expect(refresh).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.evaluate(() => {
    sessionStorage.setItem("package-sale-ended", "yes");
  });
  await refresh.click();
  await expect(page.locator(".game-buy-price")).toContainText("45.00");
  await expect(page.locator(".game-buy-price")).not.toContainText("40.50");
  await expect(check).toBeFocused();
  await expect(page.getByText(/Package refreshed/)).toBeVisible();
  await check.click();
  await expect(consent).not.toBeChecked();
  // The refreshed price needs a fresh tick; without it nothing is sent.
  await submit.click();
  await expect(page.getByText("Tick this box to continue.")).toBeVisible();
  await consent.check();
  await submit.click();
  await expect(refresh).toBeVisible();
  expect(attempts.map((a) => a.expected_amount)).toEqual(["4050", "4500"]);
  expect(attempts[0]?.expected_discount).toBeTruthy();
  expect(attempts[1]?.expected_discount).toBe("");
  expect(attempts[0]?.request_key).toBe(attempts[1]?.request_key);
});

test("shop prices each quantity on the server", async ({ page }) => {
  await isolate(page);
  await page.goto(origin + `/games/mobile-legends/shop/${product.id}`);
  // Card #561: the Options step's total is a group; the stepper is "Quantity".
  const summary = page.getByRole("group", { name: "Purchase total" });
  await expect(summary).toContainText("USD 1.70");
  await page.getByLabel("Quantity", { exact: true }).fill("5");
  await expect(summary).toContainText("USD 8.50");
  await expect(summary).toContainText("Discount (15%)");
  await review(page, "shop");
  // A slow re-price keeps the last price visible, dimmed, with a status.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByLabel("Quantity", { exact: true }).fill("7");
  await expect(summary.getByRole("status")).toHaveText("Updating price…");
  await expect(
    summary.locator('.shop-total[data-updating="true"]'),
  ).toContainText("USD 8.50");
  await page.screenshot({
    path: ".cache/discounts/customer-shop-updating-1280.png",
    fullPage: true,
  });
  await expect(summary).toContainText("USD 11.90");
});

test("account price and breakdown add up with the buyer commission", async ({
  page,
}) => {
  await isolate(page);
  await page.goto(origin + "/?view=account");
  await expect(
    page.getByRole("region", { name: "Account card price" }),
  ).toContainText("Discounted price, USD 189.00Original price USD 210.00−10%");
  await expect(page.getByLabel("Account price breakdown")).toContainText(
    "Savings included (10%)USD 21.00",
  );
  await review(page, "account");
});

test("agreement and checkout read only the saved contract", async ({
  page,
}) => {
  await isolate(page);
  await page.goto(origin + "/?view=agreement");
  await expect(page.getByText("Agreed price").first()).toBeVisible();
  const checkout = page.locator(".order-pay");
  const total = checkout.locator(".order-pay-total");
  await expect(total).toContainText("−15%");
  await expect(total.locator("s")).toBeVisible();
  await expect(checkout.locator(".ui-price-off")).toHaveCount(1);
  await review(page, "agreement");
});

test("coupon outcomes explain which reduction was used", async ({ page }) => {
  await isolate(page);
  await page.goto(origin + "/?view=coupon");
  await expect(
    page.getByText(
      "CLIMB20 gives a better price than the 15% discount, so we used the code.",
    ),
  ).toBeVisible();
  await expect(page.getByText(/CLIMB5 wasn’t used/)).toBeVisible();
  await review(page, "coupon");
});

test("an unaccepted quote is never called an agreed price", async ({
  page,
}) => {
  await isolate(page);
  await page.goto(origin + "/?view=quote");
  await expect(page.getByText("Quoted price")).toBeVisible();
  await expect(page.getByText("Agreed price")).toHaveCount(0);
  await expect(page.getByText(/price you accepted/)).toHaveCount(0);
  await review(page, "quote");
});

for (const seller of [
  "",
  "pending",
  "live",
  "live-pending",
  "on-hold",
  "expired",
  "closed",
  "rejected",
]) {
  test(`seller discount panel ${seller || "form"}`, async ({ page }) => {
    await isolate(page, seller);
    await page.goto(origin + "/?view=seller");
    if (!seller) {
      await page.getByRole("button", { name: "Request a discount" }).click();
      await page.getByRole("button", { name: "10%" }).click();
      await expect(page.getByText(preview.consent_text)).toBeVisible();
    } else {
      const labels: Record<string, string> = {
        live: "Live",
        "live-pending": "Live",
        pending: "Waiting for review",
        "on-hold": "On hold",
        expired: "Expired",
        closed: "Closed",
        rejected: "Not approved",
      };
      await expect(
        page.getByText(labels[seller] ?? "Waiting for review", { exact: true }),
      ).toBeVisible();
      if (["live", "live-pending"].includes(seller))
        await expect(
          page.getByRole("region", { name: "Price and discount" }),
        ).toContainText("Buyer paysBefore your discount USD 210.00USD 189.00");
    }
    await review(page, `seller-${seller || "form"}`);
  });
}

test("seller discount request keeps the confirmed payout locked until saved", async ({
  page,
}, info) => {
  const unexpected = await isolate(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const writes: unknown[] = [];
  await page.route(
    "**/api/v1/submissions/submission/discount",
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      writes.push(route.request().postDataJSON());
      await held;
      await route.fulfill({ json: sellerRequest("pending") });
    },
  );
  await page.goto(origin + "/?view=seller");
  await page.getByRole("button", { name: "Request a discount" }).click();
  await page.getByRole("button", { name: "10%", exact: true }).click();
  const consent = page.getByRole("checkbox", { name: preview.consent_text });
  await consent.check();
  await page.getByRole("button", { name: "Send for approval" }).click();
  try {
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0]).toMatchObject({
      percent: 10,
      preview_hash: "hash",
      consent: true,
      request_key: expect.any(String),
    });
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(
        page.getByRole("textbox", { name: "Discount percentage" }),
      ).toBeDisabled();
      await expect(
        page.getByRole("button", { name: "On a date" }),
      ).toBeDisabled();
      await expect(consent).toBeChecked();
      await expect(consent).toBeDisabled();
      await expect(
        page.getByRole("region", { name: "If approved" }),
      ).toContainText("USD 162.00");
      await consent.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: info.outputPath(`seller-submit-discount-${String(width)}.png`),
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  } finally {
    release();
  }
  await expect(page.getByText("Request sent for review.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes).toHaveLength(1);
  expect(unexpected).toEqual([]);
});

test("reserved removal preserves a separate pending request and restores focus", async ({
  page,
}) => {
  const unexpected = await isolate(page, "reserved");
  await page.goto(origin + "/?view=seller");
  const remove = page.getByRole("button", {
    name: "Remove discount",
    exact: true,
  });
  await expect(remove).toBeEnabled();
  await remove.click();
  const dialog = page.getByRole("alertdialog", { name: "Remove discount?" });
  await expect(
    dialog.getByRole("button", { name: "Keep discount" }),
  ).toBeFocused();
  await expect(dialog).toContainText(
    "The current reservation keeps its agreed price and payout.",
  );
  await review(page, "seller-reserved-remove");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await remove.click();
  await dialog
    .getByRole("button", { name: "Remove discount", exact: true })
    .click();
  await expect(remove).toHaveCount(0);
  const card = page.getByRole("region", { name: "Price and discount" });
  await expect(card).toBeFocused();
  await expect(card.getByText("10% off request")).toBeVisible();
  await expect(card.getByText("On hold", { exact: true })).toBeVisible();
  expect(unexpected).toEqual([]);
});

test("seller preview failure keeps inputs and retries with fresh consent", async ({
  page,
}) => {
  await isolate(page, "preview-error");
  await page.goto(origin + "/?view=seller");
  await page.getByRole("button", { name: "Request a discount" }).click();
  await page.getByRole("button", { name: "10%" }).click();
  await expect(
    page.getByRole("button", { name: "Retry price preview" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send for approval" }),
  ).toBeDisabled();
  await review(page, "seller-preview-error");
  await page.getByRole("button", { name: "Retry price preview" }).click();
  await expect(
    page.getByRole("checkbox", { name: preview.consent_text }),
  ).not.toBeChecked();
  await expect(
    page.getByRole("textbox", { name: "Discount percentage" }),
  ).toHaveValue("10");
});

test("positive cent savings remain visible below one percent", async ({
  page,
}) => {
  await isolate(page);
  await page.goto(origin + "/?view=tiny");
  const small = page.getByRole("region", { name: "Small savings" });
  await expect(small.getByText("−<1%", { exact: true })).toHaveCount(3);
  await expect(
    small.getByText("Discount (<1%)", { exact: true }),
  ).toBeVisible();
  await expect(small).toContainText("You save USD 0.01");
  await expect(small).not.toContainText("−0%");
  await review(page, "tiny-saving");
});

test("current immersive package and account cards keep real artwork and matching range endpoints", async ({
  page,
}) => {
  const unexpected = await isolate(page);
  await page.goto(origin + "/?view=cards");
  // P-2 / card #560: a package card is one whole-card link.
  const mixed = page
    .locator(".game-package")
    .filter({ hasText: "Mixed option discounts" });
  await expect(mixed).toHaveAttribute(
    "href",
    "/games/mobile-legends/packages/mixed",
  );
  await expect(mixed.getByText("Lowest option").locator("..")).toContainText(
    "USD 8.00Original price USD 20.00",
  );
  await expect(mixed.getByText("Highest option").locator("..")).toContainText(
    "USD 9.00Original price USD 10.00",
  );
  // P-2: these packages have no rank climb, so their cards show the package
  // glyph and no picture (mlbb-catalog.spec checks a climb's two emblems);
  // the account plates' rank emblems are the only tile images, and each one
  // loads.
  await expect(page.locator(".game-package img")).toHaveCount(0);
  const emblems = page.locator(".account-card .tile-plate img");
  for (const image of await emblems.all()) await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      emblems.evaluateAll(
        (images) =>
          images.length > 0 &&
          images.every(
            (image) =>
              image instanceof HTMLImageElement &&
              image.complete &&
              image.naturalWidth > 0,
          ),
      ),
    )
    .toBe(true);
  await expect(page.getByText("From", { exact: true })).toHaveCount(0);
  const account = page
    .getByRole("article")
    .filter({ hasText: "Mythical Glory · 132 heroes" });
  await expect(account.locator(".ui-price-now")).toBeVisible();
  await expect(account.locator(".ui-price-now")).toContainText("USD 189.00");
  await expect(account.locator("s")).toBeVisible();
  await expect(account.locator("s")).toContainText("USD 210.00");
  await expect(account.getByText("−10%", { exact: true })).toBeVisible();
  await review(page, "immersive-cards");
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  // An account without screenshots still shows its rank plate (P-2); its
  // long copy starts below the plate and stays inside the card.
  const fallback = page
    .locator(".account-card")
    .filter({ hasText: "Long collection title with a missing image" })
    .first();
  await fallback.scrollIntoViewIfNeeded();
  await expect(fallback.locator(".tile-plate img")).toHaveAttribute(
    "data-rank",
    "glory",
  );
  await expect(fallback.locator(".ui-price-now")).toBeVisible();
  await expect(fallback.getByText("−10%", { exact: true })).toBeVisible();
  expect(
    await fallback.evaluate((node) => {
      const plate = node.querySelector(".tile-plate");
      const copy = node.querySelector(".immersive-copy");
      if (!plate || !copy) return false;
      const bottom = plate.getBoundingClientRect().bottom;
      return (
        [...copy.children].every(
          (child) => child.getBoundingClientRect().top >= bottom + 8,
        ) && node.scrollHeight <= node.clientHeight + 2
      );
    }),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expectAccountTextFits(fallback);
  await fallback.screenshot({
    path: ".cache/discounts/customer-account-fallback-text200-390.png",
  });
  expect(unexpected).toEqual([]);
});

test("shop cards keep real artwork and no-From mixed option ranges", async ({
  page,
}) => {
  const unexpected = await isolate(page);
  await page.goto(origin + "/games/mobile-legends/shop");
  // Card #561: shop tiles are `li.shop-tile` (canvas Shop board).
  const mixed = page
    .locator(".shop-tile")
    .filter({ hasText: "Mixed region pass options" });
  await expect(mixed.getByText("Lowest option").locator("..")).toContainText(
    "USD 8.00Original price USD 20.00",
  );
  // An item with its own art shows that art in its tile.
  await expect(mixed.locator(".shop-item-own-art img")).toHaveAttribute(
    "src",
    /mlbb-mythic-climb/,
  );
  await expect(page.getByText("From", { exact: true })).toHaveCount(0);
  // A pass on the shared game key art shows its item cut-out instead of
  // repeating the key art.
  const shared = page
    .locator(".shop-tile")
    .filter({ hasText: "Weekly Diamond Pass" });
  await expect(shared.locator(".shop-item-cutout")).toHaveAttribute(
    "data-picture",
    "pass-weekly",
  );
  await expect(shared.locator("img[src*='game-mlbb']")).toHaveCount(0);
  await review(page, "immersive-shop");
  expect(unexpected).toEqual([]);
});

test("accepted order list shows the saved original and accepted price", async ({
  page,
}) => {
  const unexpected = await isolate(page);
  await page.goto(origin + "/?view=orders");
  const price = page.locator(".op-row-price");
  await expect(price).toContainText("USD 63.75");
  await expect(price.locator("s")).toHaveText("Original price USD 75.00");
  await expect(price.getByText("−15%", { exact: true })).toHaveCount(1);
  await review(page, "accepted-list");
  expect(unexpected).toEqual([]);
});

test("seller request reflows at 200 percent text on mobile", async ({
  page,
}) => {
  const unexpected = await isolate(page);
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(origin + "/?view=seller");
  await page.getByRole("button", { name: "Request a discount" }).click();
  await page.getByRole("button", { name: "10%" }).click();
  await expect(
    page.getByRole("checkbox", { name: preview.consent_text }),
  ).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const consent = page.getByRole("checkbox", { name: preview.consent_text });
  await expect(consent).not.toBeChecked();
  await consent.check();
  await expect(
    page.getByRole("button", { name: "Send for approval" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: ".cache/discounts/customer-seller-text200-390.png",
    fullPage: true,
  });
  expect(unexpected).toEqual([]);
});

test("discounted immersive artwork retains reduced-motion behavior", async ({
  page,
}) => {
  const unexpected = await isolate(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(origin + "/?view=cards");
  // DESIGN §6.7: no lift and no zoom under reduced motion; the card's rank
  // pair (card #560) stands in for the old card picture.
  const card = page
    .locator(".game-package")
    .filter({ hasText: "Mixed option discounts" });
  const image = card.locator(".game-package-ranks");
  await card.scrollIntoViewIfNeeded();
  const bounds = await image.boundingBox();
  await card.hover();
  expect(await image.evaluate((node) => getComputedStyle(node).transform)).toBe(
    "none",
  );
  expect(await image.boundingBox()).toEqual(bounds);
  expect(
    await image.evaluate((node) =>
      node.getAnimations().every((animation) => {
        const effect = animation.effect;
        return (
          !(effect instanceof KeyframeEffect) ||
          effect
            .getKeyframes()
            .every(
              (frame) => !("transform" in frame) || frame.transform === "none",
            )
        );
      }),
    ),
  ).toBe(true);
  // DESIGN §10: reduced motion collapses every duration token to 0.01 ms.
  expect(
    await card.evaluate((node) =>
      getComputedStyle(node)
        .transitionDuration.split(",")
        .every((value) => parseFloat(value) <= 0.00001),
    ),
  ).toBe(true);
  await expect(card.getByText("−60%", { exact: true })).toBeVisible();
  await page.screenshot({
    path: ".cache/discounts/customer-immersive-reduced-motion-1440.png",
    fullPage: true,
  });
  expect(unexpected).toEqual([]);
});
