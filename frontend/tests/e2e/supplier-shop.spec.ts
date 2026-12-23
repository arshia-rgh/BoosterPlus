import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { everySectionAxe } from "./section-axe";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // A private dependency cache: specs running in parallel never re-optimise
    // each other's fixture.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-supplier-shop-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/supplier-shop", import.meta.url)),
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
// Card #561: the product page opens on Options; Continue reaches Delivery.
async function toDelivery(page: Page) {
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Where should we deliver?" }),
  ).toBeFocused();
}
test("fresh quote, keyboard validation and uncertain reservation retain one request", async ({
  page,
}, info) => {
  await page.goto(
    origin + "/games/example/shop/synthetic-product?stage=uncertain",
  );
  // The quantity is chosen on Options, before the delivery details.
  await page.getByLabel("Quantity", { exact: true }).fill("1.5");
  await toDelivery(page);
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByLabel("Player ID")).toBeFocused();
  await page.getByLabel("Player ID").fill("synthetic-player");
  await page.getByLabel("Server", { exact: true }).selectOption("eu");
  await page.getByLabel("Game password").fill("synthetic-password");
  await page.getByRole("button", { name: "Review order" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Review your purchase" }),
  ).toBeFocused();
  await expect(page.getByText("USD 17.25", { exact: true })).toBeVisible();
  expect(
    await page
      .getByRole("button", { name: "Back", exact: true })
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe(
    await page
      .getByRole("button", { name: "Continue to payment" })
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  // FORMS172: consent sits on its own row above the payment actions; its
  // terms box sits directly above it (DESIGN §6.9).
  const consentBox = page.getByLabel(
    "I confirm the delivery details, region, price and product terms",
  );
  await consentBox.scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("region", {
      name: "Delivery, cancellation, refund and fee terms",
    }),
  ).toBeVisible();
  const consent = await consentBox.boundingBox();
  const pay = await page
    .getByRole("button", { name: "Continue to payment" })
    .boundingBox();
  expect(consent && pay).toBeTruthy();
  expect(
    (pay?.y ?? 0) - (consent?.y ?? 0) - (consent?.height ?? 0),
  ).toBeGreaterThan(8);
  expect(
    await page.evaluate(
      () => window.nexusUIRequests.find((r) => r.path.endsWith("/quote"))?.body,
    ),
  ).toEqual({
    release_id: "synthetic-release",
    quantity: "1.5",
  });
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    // The steps keep the column's gap to their form inside its wrapper (#858).
    expect(
      await page.locator(".shop-order-form").evaluate((form) => {
        const steps = form.querySelector(".purchase-stepper");
        const next = form.querySelector(".shop-step-card:not([hidden])");
        return Math.round(
          (next?.getBoundingClientRect().top ?? 0) -
            (steps?.getBoundingClientRect().bottom ?? 0),
        );
      }),
    ).toBe(18);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`purchase-${String(width)}.png`),
      fullPage: true,
    });
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(
    page.getByRole("button", { name: "Check this order" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(1);
  // While the reservation is uncertain the review offers no way back.
  await expect(
    page.getByRole("button", { name: "Back", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("uncertain.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Check this order" }).click();
  await expect(
    page.getByRole("heading", { name: "Existing payment destination" }),
  ).toBeVisible();
  // 03 §3.1, round 8 (F8): the Payment path itself, carrying the state that
  // focuses its heading (paymentPage, checkout.tsx).
  await expect(page).toHaveURL(/\/orders\/[^/?#]+\/payment$/);
  expect(
    await page.evaluate(
      () =>
        (window.history.state as { usr?: { focusPayment?: boolean } } | null)
          ?.usr?.focusPayment,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() => {
      const requests = window.nexusUIRequests.filter((r) =>
        r.path.endsWith("/supplier-reserve"),
      );
      return (
        requests.length === 2 &&
        JSON.stringify(requests[0]?.body) === JSON.stringify(requests[1]?.body)
      );
    }),
  ).toBe(true);
});
test("expiry blocks payment and session loss clears private values and late reservation", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(
    origin + "/games/example/shop/synthetic-product?stage=expiry&method=code",
  );
  await toDelivery(page);
  await page.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("checkbox").check();
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("button", { name: "Refresh price" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue to payment" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Refresh price" }).click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.goto(
    origin + "/games/example/shop/synthetic-product?stage=delayed",
  );
  await toDelivery(page);
  await page.getByLabel("Player ID").fill("synthetic-private");
  await page.getByLabel("Server", { exact: true }).selectOption("eu");
  await page.getByLabel("Game password").fill("synthetic-secret");
  await page.getByRole("button", { name: "Review order" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.evaluate(() => {
    window.expireNexusSession();
    window.finishNexusRequest();
  });
  await expect(
    page.getByRole("link", { name: "Sign in to recover your request" }),
  ).toBeVisible();
  await expect(page.getByLabel("Game password")).toHaveCount(0);
  await expect(page).toHaveURL(/\/games\/example\/shop\/synthetic-product/);
});
test("private codes wrap, expire after reveal and disappear on changed order context", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.goto(origin + "/delivery?method=code");
  await page.clock.fastForward(59000);
  await page.getByRole("button", { name: "Reveal my codes" }).click();
  const codes = page.getByRole("region", { name: "Private delivery codes" });
  await expect(codes).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Redeem code at redeem.example.invalid" }),
  ).toHaveAttribute("rel", "noreferrer noopener");
  await expect(
    page.getByRole("heading", { name: "Your delivery codes" }),
  ).toBeFocused();
  await page.clock.fastForward(2000);
  await expect(codes).toBeVisible();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`codes-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page.clock.fastForward(58000);
  await expect(codes).toHaveCount(0);
  await page.getByRole("button", { name: "Reveal my codes" }).click();
  await page.getByRole("button", { name: "Hide codes" }).click();
  await expect(
    page.getByRole("button", { name: "Reveal my codes" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Reveal my codes" }).click();
  await expect(codes).toBeVisible();
  await page.evaluate(() => {
    window.setNexusDelivery("held");
  });
  await expect(codes).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Delivery needs support review" }),
  ).toBeVisible();
});
// #344 moved the foreign-host check to the server (suppliers.verificationURL);
// the page still refuses an unsafe URL shape (http, embedded credentials).
test("delivery actions handle errors and reject an unsafe verification URL", async ({
  page,
}, info) => {
  await page.goto(origin + "/delivery?state=pending&stage=error");
  await page.getByRole("button", { name: "Check required action" }).click();
  await expect(page.getByRole("alert")).toBeFocused();
  await page.goto(origin + "/delivery?state=pending&stage=unsafe");
  await page.getByRole("button", { name: "Check required action" }).click();
  await expect(
    page.getByText("The action could not be verified. Contact support."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Continue secure verification" }),
  ).toHaveCount(0);
  await page.goto(origin + "/delivery?state=pending");
  await page.getByRole("button", { name: "Check required action" }).click();
  await expect(
    page.getByRole("link", { name: "Continue secure verification" }),
  ).toHaveAttribute("rel", "noreferrer noopener");
  await expect(
    page.getByRole("heading", { name: "Action needed to complete delivery" }),
  ).toBeVisible();
  expect(
    await page
      .getByRole("button", { name: "Refresh delivery" })
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe(
    await page
      .getByRole("link", { name: "Continue secure verification" })
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  await page.screenshot({
    path: info.outputPath("verification.png"),
    fullPage: true,
  });
  await page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
  });
  await expect(
    page.getByRole("link", { name: "Continue secure verification" }),
  ).toHaveCount(0);
});
/**
 * Admin editors are read-only below 768 (DESIGN §7.4, 04 §14.1 C; the
 * read-only state is checked separately). Editing flows on the phone
 * project therefore run at the narrowest editing width.
 */
async function editingWidth(page: Page) {
  const size = page.viewportSize();
  if (size && size.width < 768)
    await page.setViewportSize({ width: 768, height: size.height });
}

test("reviewed library prepares a private listing in the real editor", async ({
  page,
}, info) => {
  await editingWidth(page);
  await page.goto(origin + "/admin/shop/suppliers");
  await expect(
    page.getByLabel("Supplier environment").locator("option"),
  ).toHaveText(["Nexus · Sandbox", "Nexus · Production", "FazerCards · Live"]);
  await page.screenshot({
    path: info.outputPath("private-library.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Prepare listing draft" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/admin\/shop\/synthetic-product$/);
  await expect(
    page.getByRole("heading", { name: "Shop product editor" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Stock", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Publication", exact: true }).click();
  await page.getByRole("button", { name: "Preview saved revision" }).click();
  await expect(
    page.getByRole("article", { name: "Private customer preview" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("admin-preview.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(() =>
      window.nexusUIRequests
        .filter((r) => r.method === "POST")
        .map((r) => r.path),
    ),
  ).toEqual(["/api/v1/admin/shop/supplier-listings"]);
});
test("linked supplier refresh reads saved version and opens the existing private editor", async ({
  page,
}, info) => {
  await page.goto(origin + "/admin/shop/suppliers?stage=linked");
  await expect(
    page.getByRole("link", { name: "Open listing draft" }),
  ).toHaveAttribute("href", "/admin/shop/synthetic-product");
  const refresh = page.getByRole("button", {
    name: "Refresh draft from supplier settings",
  });
  if ((page.viewportSize()?.width ?? 1280) < 768) {
    // J2 / R-088: below 768 the admin is for reading; the refresh is not
    // offered and nothing is sent.
    await expect(refresh).toBeHidden();
    expect(
      await page.evaluate(() =>
        window.nexusUIRequests.filter((r) => r.method === "POST"),
      ),
    ).toEqual([]);
    return;
  }
  await refresh.click();
  await expect(page).toHaveURL(/\/admin\/shop\/synthetic-product$/);
  await expect(
    page.getByRole("heading", { name: "Shop product editor" }),
  ).toBeVisible();
  const ledger = await page.evaluate(() => window.nexusUIRequests);
  const prepare = ledger.findIndex((r) => r.method === "POST");
  expect(ledger[prepare]?.path).toBe("/api/v1/admin/shop/supplier-listings");
  expect(ledger[prepare]?.body.shop_version).toBe(7);
  expect(
    ledger
      .slice(0, prepare)
      .some(
        (r) =>
          r.method === "GET" &&
          r.path === "/api/v1/admin/shop/products/synthetic-product",
      ),
  ).toBe(true);
  expect(ledger.filter((r) => r.method === "POST")).toHaveLength(1);
  await page.screenshot({
    path: info.outputPath("refreshed-draft.png"),
    fullPage: true,
  });
});
test("unpaid, pending, uncertain, partial and cancelled statuses give truthful next steps", async ({
  page,
}, info) => {
  for (const state of [
    "awaiting_payment",
    "pending",
    "unresolved",
    "partial",
    "cancelled",
  ]) {
    await page.goto(origin + `/delivery?state=${state}&method=account`);
    await expect(
      page.getByRole("button", { name: "Reveal my codes" }),
    ).toHaveCount(0);
    if (state === "partial")
      await expect(
        page.getByText(
          "Delivered 0.5 of 1.5 requested. Support will review the remaining amount.",
        ),
      ).toBeVisible();
    if (state === "awaiting_payment")
      await expect(
        page.getByRole("link", { name: "Continue to payment" }),
      ).toHaveAttribute("href", "/orders/synthetic-order/payment");
    if (state === "unresolved")
      await expect(
        page.getByText(
          /Your payment is confirmed and your delivery is processing/,
        ),
      ).toBeVisible();
    if (state !== "pending")
      await expect(
        page.getByRole("button", { name: "Check required action" }),
      ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`${state}.png`),
      fullPage: true,
    });
  }
  for (const state of ["pending", "completed"]) {
    await page.goto(
      origin + `/delivery?state=${state}&method=code&stage=review`,
    );
    await expect(
      page.getByRole("heading", { name: "Delivery needs support review" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: /Reveal my codes|Check required action/,
      }),
    ).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`${state}-review.png`),
      fullPage: true,
    });
  }
});
test("protected reveal uses the real recent-verification dialog and does not resume after privacy changes", async ({
  page,
}, info) => {
  await page.goto(origin + "/delivery?method=code&stage=reauth");
  await page.getByRole("button", { name: "Reveal my codes" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Private delivery codes" }),
  ).toHaveCount(0);
  await dialog.getByLabel("Six-digit authenticator code").fill("123456");
  await page.screenshot({
    path: info.outputPath("recent-verification.png"),
    fullPage: true,
  });
  await dialog.getByRole("button", { name: "Verify and continue" }).click();
  await expect(
    page.getByRole("region", { name: "Private delivery codes" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        window.nexusUIRequests.filter((r) => r.path.endsWith("/shop/codes"))
          .length,
    ),
  ).toBe(2);
  await page.goto(
    origin + "/delivery?method=account&state=pending&stage=reauth",
  );
  await page.getByRole("button", { name: "Check required action" }).click();
  await expect(dialog).toBeVisible();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("blur"));
  });
  await dialog.getByLabel("Six-digit authenticator code").fill("123456");
  await dialog.getByRole("button", { name: "Verify and continue" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Continue secure verification" }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        window.nexusUIRequests.filter((r) => r.path.endsWith("/shop/action"))
          .length,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "Check required action" }).click();
  await expect(
    page.getByRole("link", { name: "Continue secure verification" }),
  ).toBeVisible();
});
test("combined storefront filters preserve manual products and returning shop context", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/shop");
  await expect(page.locator(".shop-tile")).toHaveCount(4);
  await expect(
    page.getByRole("heading", { name: "PLAYORA manual product" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Regional digital code" }),
  ).toBeVisible();
  // Card #561: the filters sit inline and each applies as it changes.
  await page.getByLabel("Region", { exact: true }).selectOption("Türkiye");
  await expect(page).toHaveURL(/region=T/);
  await page.getByRole("button", { name: "Upgrades", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Upgrades", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/category=Upgrades/);
  await page
    .getByLabel("Delivery method", { exact: true })
    .selectOption("account");
  await expect(page.locator(".shop-tile")).toHaveCount(1);
  expect(
    await page.evaluate(
      () =>
        window.nexusUIRequests.filter((r) => r.path.endsWith("/shop/filters"))
          .length,
    ),
  ).toBe(1);
  await page.screenshot({
    path: info.outputPath("browse-filtered.png"),
    fullPage: true,
  });
  await page
    .getByRole("link", { name: /^Example game · Regional upgrade/ })
    .click();
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Shop", exact: true })
    .click();
  await expect(page.getByLabel("Delivery method", { exact: true })).toHaveValue(
    "account",
  );
  await expect(page.getByLabel("Region", { exact: true })).toHaveValue(
    "Türkiye",
  );
  await expect(
    page.getByRole("button", { name: "Upgrades", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByLabel("Delivery method", { exact: true })
    .selectOption("manual");
  await expect(page.locator(".shop-tile")).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: "PLAYORA manual product" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        window.nexusUIRequests.filter((r) => r.path.endsWith("/shop/filters"))
          .length,
    ),
  ).toBe(2);
});
test("admin list and queue distinguish supplier orders from manual work", async ({
  page,
}, info) => {
  await page.goto(origin + "/admin/shop");
  // DataTable (DESIGN §6.9): game, delivery and state are columns; below
  // 768 rows become stacked cards whose cells read "Label value".
  const products = page.getByRole("table", { name: "Shop products" });
  for (const [title, delivery] of [
    ["Example game · Regional upgrade", "Supplier delivery"],
    ["PLAYORA manual product", "Manual delivery"],
  ] as const) {
    const row = products.getByRole("row").filter({ hasText: title });
    await expect(row).toHaveCount(1);
    for (const [label, value] of [
      ["Game", "Example game"],
      ["Delivery", delivery],
      ["State", "Draft"],
    ] as const)
      await expect(
        row.getByRole("cell", {
          name: new RegExp(`^(?:${label} )?${value}$`),
        }),
      ).toBeVisible();
  }
  await page.screenshot({
    path: info.outputPath("admin-products.png"),
    fullPage: true,
  });
  // Below 1024 the admin modules sit in the "Open navigation" sheet (DESIGN §7.3).
  const menu = page.getByRole("button", {
    name: "Open navigation",
    exact: true,
  });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByRole("navigation", { name: "Admin navigation", exact: true })
    .getByRole("link", { name: "Shop deliveries" })
    .click();
  // AdmShopOrders: one "Shop deliveries" table at every width (label/value
  // cards below 1280, so a cell's name may start with its column label).
  const cell = (value: string) =>
    page
      .getByRole("table", { name: "Shop deliveries" })
      .getByRole("cell", { name: new RegExp(`(?:^|\\s)${value}$`) });
  await expect(cell("Supplier delivery")).toBeVisible();
  await expect(cell("Unclaimed")).toBeVisible();
  // Each row still says when its delivery last changed.
  await expect(
    page
      .getByRole("table", { name: "Shop deliveries" })
      .locator("tbody time[datetime]")
      .first(),
  ).toBeVisible();
  // The queue is a row of view tabs.
  await page
    .getByRole("navigation", { name: "Delivery queue views" })
    .getByRole("link", { name: "From supplier", exact: true })
    .click();
  await expect(cell("Unclaimed")).toHaveCount(0);
  const orderLink = page.getByRole("link", {
    name: "Order supplier",
    exact: true,
  });
  await expect(orderLink).toHaveAttribute(
    "href",
    "/admin/orders/supplier-order?section=fulfillment",
  );
  await expect(orderLink).toBeVisible();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await orderLink.scrollIntoViewIfNeeded();
    const box = await orderLink.boundingBox();
    expect(box && box.x >= 0 && box.x + box.width <= width).toBeTruthy();
    await orderLink.focus();
    await expect(orderLink).toBeFocused();
    await page.screenshot({
      path: info.outputPath(`supplier-queue-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page.screenshot({
    path: info.outputPath("supplier-queue.png"),
    fullPage: true,
  });
  await orderLink.click();
  await expect(page).toHaveURL(
    origin + "/admin/orders/supplier-order?section=fulfillment",
  );
  await expect(
    page.getByRole("heading", { name: "Existing staff order destination" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      window.nexusUIRequests.filter((r) => r.method === "POST"),
    ),
  ).toEqual([]);
});
test("shop editor toolbar actions share one gap and left edge", async ({
  page,
}) => {
  // AdmShopProduct: Refresh and Save sit in the page header. R-088: below
  // 768 the editor is for reading, so Save is not shown; 768 is the
  // narrowest width that shows it.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/shop/synthetic-product");
  await expect(
    page.getByRole("button", { name: "Save product draft" }),
  ).toBeHidden();
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(
    page.getByRole("button", { name: "Save product draft" }),
  ).toBeVisible();
  const actions = page.locator(
    ".shop-editor-actions > :is(.btn, [data-edit-entry])",
  );
  await expect(actions.first()).toBeVisible();
  expect(
    await actions.evaluateAll((items) =>
      items.map((item) => getComputedStyle(item).marginInlineStart),
    ),
  ).toEqual(Array.from({ length: await actions.count() }, () => "0px"));
});
test("every shop editor section keeps heading order (round 31)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(origin + "/admin/shop/synthetic-product");
  await everySectionAxe(page);
});
test("manual products retain recipient checkout and staff claim and proof submission", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/shop/manual-product");
  await toDelivery(page);
  await page.getByLabel("Player ID").fill("synthetic-manual-player");
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(
    page.getByRole("heading", { name: "Review your purchase" }),
  ).toBeFocused();
  await page.screenshot({
    path: info.outputPath("manual-purchase.png"),
    fullPage: true,
  });
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(
    page.getByRole("heading", { name: "Existing payment destination" }),
  ).toBeVisible();
  // 03 §3.1, round 8 (F8): the Payment path itself, carrying the state that
  // focuses its heading (paymentPage, checkout.tsx).
  await expect(page).toHaveURL(/\/orders\/[^/?#]+\/payment$/);
  expect(
    await page.evaluate(
      () =>
        (window.history.state as { usr?: { focusPayment?: boolean } } | null)
          ?.usr?.focusPayment,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(() =>
      window.nexusUIRequests.some((r) =>
        r.path.endsWith("/shop/manual-product/reserve"),
      ),
    ),
  ).toBe(true);
  await page.goto(origin + "/admin/manual-delivery");
  await page
    .getByRole("combobox", { name: "Action", exact: true })
    .selectOption("claim");
  await page
    .getByLabel("Customer-visible update")
    .fill("Starting this synthetic manual delivery.");
  await page.getByRole("button", { name: "Confirm: Claim delivery" }).click();
  await expect(page.getByText("Assigned to you.")).toBeVisible();
  await page
    .getByRole("button", { name: "View my authorized recipient details" })
    .click();
  await expect(
    page.getByText("synthetic-manual-player", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Action", exact: true })
    .selectOption("submit");
  await page
    .getByLabel("Customer-visible update")
    .fill("Synthetic manual delivery is ready for review.");
  await page.getByLabel("Delivery evidence").selectOption("synthetic-proof");
  await page.screenshot({
    path: info.outputPath("manual-proof.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Confirm: Submit delivery for review" })
    .click();
  await expect(
    page
      .getByRole("combobox", { name: "Action", exact: true })
      .locator("option[value='approve']"),
  ).toHaveCount(1);
  expect(
    await page.evaluate(() =>
      window.nexusUIRequests.some(
        (r) =>
          r.path.includes("supplier-reserve") || r.path.includes("/shop/codes"),
      ),
    ),
  ).toBe(false);
});
test("closed and held parent orders override stale supplier availability", async ({
  page,
}, info) => {
  for (const parent of ["cancelled", "expired", "rejected", "on_hold"]) {
    for (const state of ["awaiting_payment", "pending", "completed"]) {
      await page.goto(
        origin + `/delivery?method=code&state=${state}&parent=${parent}`,
      );
      await expect(
        page.getByRole("button", {
          name: /Reveal my codes|Check required action/,
        }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("link", { name: "Continue to payment" }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("heading", {
          name:
            parent === "expired"
              ? "Order expired"
              : parent === "rejected"
                ? "Order not accepted"
                : parent === "cancelled"
                  ? "Order cancelled"
                  : "Delivery needs support review",
        }),
      ).toBeVisible();
      if (state === "completed")
        await page.screenshot({
          path: info.outputPath(`parent-${parent}.png`),
          fullPage: true,
        });
    }
  }
});

test("published detail prices stay clear before quote and while buying is unavailable", async ({
  page,
}, info) => {
  for (const [id, stage] of [
    ["synthetic-product", "unavailable"],
    ["synthetic-product", "fixed-price"],
    ["manual-product", "ready"],
  ] as const) {
    await page.goto(
      origin + `/games/example/shop/${id}?stage=${stage}&method=id`,
    );
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      // Card #561: the published price sits under the title (no mobile
      // action bar repeats it any more).
      const price = page.locator(
        ".shop-pd-price > .shop-published-price strong",
      );
      await expect(price).toHaveText("USD 5.75");
      await price.scrollIntoViewIfNeeded();
      // Money is weight 600, the heaviest weight in use (DESIGN §2.2).
      expect(
        Number(await price.evaluate((el) => getComputedStyle(el).fontWeight)),
      ).toBe(600);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.screenshot({
        path: info.outputPath(`price-${stage}-${String(width)}.png`),
        fullPage: true,
      });
    }
    // The region flag now marks the product's shop tile, not its page.
    // No method filter: the list would drop the manual product.
    await page.goto(origin + `/games/example/shop?stage=${stage}`);
    const tile = page
      .locator(".shop-tile")
      .filter({ has: page.locator(`a[href$="/shop/${id}"]`) });
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const badge = tile.locator(".shop-tile-region .shop-region-badge");
      await expect(badge.locator('[data-region="tr"]')).toBeVisible();
      await expect
        .poll(() =>
          badge
            .locator("img")
            .evaluate((el) => (el as HTMLImageElement).naturalWidth),
        )
        .toBeGreaterThan(0);
      const flagBox = await badge.locator("img").boundingBox();
      expect(flagBox && flagBox.width <= 26 && flagBox.height <= 20).toBe(true);
      await expect(tile.locator(".shop-published-price strong")).toHaveText(
        "USD 5.75",
      );
    }
  }
});

test("region badges retain artwork and readable region names on desktop and phone", async ({
  page,
}, info) => {
  for (const [region, flags] of [
    ["Global", ["global"]],
    ["Indonesia", ["id"]],
    ["Singapore / Malaysia", ["sg", "my"]],
    ["Europe", []],
  ] as const) {
    await page.goto(
      origin +
        "/games/example/shop/synthetic-product?stage=unavailable&method=id&badge=" +
        encodeURIComponent(region),
    );
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      // Card #561: the product page names the region in its region note
      // (shown on Options while ordering is unavailable); the flags mark
      // the shop tile (below).
      const note = page.locator(".shop-pd .ui-note");
      await expect(note).toBeVisible();
      await expect(note).toContainText(
        region === "Global"
          ? "Check your account region. This is a Global pack."
          : `Check your account region. This pack works only in ${region}.`,
      );
      const art = page
        .locator(".shop-pd-art")
        .getByRole("img", { name: "Mobile Legends artwork" });
      await expect(art).toBeVisible();
      await expect
        .poll(() => art.evaluate((el) => (el as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      await page.locator(".shop-pd-art").scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(
          `region-${region.replaceAll(/[^a-zA-Z]/g, "")}-${String(width)}.png`,
        ),
        fullPage: true,
      });
    }
    await page.goto(
      origin +
        "/games/example/shop?stage=unavailable&method=id&badge=" +
        encodeURIComponent(region),
    );
    const pill = page
      .locator(".shop-tile")
      .filter({ has: page.locator('a[href$="/shop/synthetic-product"]') })
      .locator(".shop-tile-region");
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(pill).toContainText(region);
      await expect(
        pill.locator(".shop-region-badge [data-region]"),
      ).toHaveCount(flags.length);
      for (const flag of flags)
        await expect(pill.locator(`[data-region="${flag}"]`)).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
});

test("manual option price ranges remain readable", async ({ page }, info) => {
  await page.goto(origin + "/games/example/shop/manual-product?stage=range");
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const price = page.locator(".shop-pd-price .shop-published-price");
    await expect(price.locator("strong")).toHaveText("USD 5.75 – 12.34");
    await expect(price.locator("small")).toHaveText("By option");
    await price.scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`range-${String(width)}.png`),
      fullPage: true,
    });
  }
});

for (const width of [320, 390, 1440]) {
  test(`Global voucher restriction stays readable before payment at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      origin +
        "/games/example/shop/synthetic-product?method=code&restriction=mlbb-global-voucher",
    );
    const notice = page.getByRole("note", { name: "Account restrictions" });
    // Card #561: the restriction shows on the Delivery step, then again in
    // the inline review (the delivery card is hidden there).
    await toDelivery(page);
    await expect(notice).toContainText(
      "accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia.",
    );
    await expect(notice).toBeVisible();
    const titleSize = () =>
      notice
        .locator("strong")
        .evaluate((node) => getComputedStyle(node).fontSize);
    const deliverySize = await titleSize();
    await page.getByRole("button", { name: "Review order" }).click();
    await expect(
      page.getByRole("heading", { name: "Review your purchase" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Review your purchase" })
        .getByRole("note", { name: "Account restrictions" }),
    ).toContainText(
      "accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia.",
    );
    await expect(notice).toHaveCount(1);
    const reviewSize = await titleSize();
    expect(reviewSize).toBe(deliverySize);
    expect(Number.parseFloat(reviewSize)).toBeLessThanOrEqual(16);
    const consent = page.getByLabel(
      "I confirm the delivery details, region, price and product terms",
    );
    const box = await notice.last().boundingBox();
    const check = await consent.boundingBox();
    expect(box && check && box.y + box.height <= check.y).toBeTruthy();
    // The confirm button stays enabled; missing consent is named on the box.
    await expect(
      page.getByRole("button", { name: "Continue to payment" }),
    ).toBeEnabled();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    const accessibility = await new AxeBuilder({ page })
      .include(".shop-product-notices")
      .analyze();
    expect(accessibility.violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath("global-voucher-review.png"),
      fullPage: true,
    });
  });
}
test("Global voucher restriction remains visible while purchases are disabled", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    origin +
      "/games/example/shop/synthetic-product?method=code&restriction=mlbb-global-voucher&stage=unavailable",
  );
  // Options keeps the restriction in view when Delivery can't be reached.
  await expect(
    page.getByRole("note", { name: "Account restrictions" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("button", { name: "Review order" })).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(
      () =>
        window.nexusUIRequests.filter(
          (r) => r.path.endsWith("/reserve") || r.path.endsWith("/quote"),
        ).length,
    ),
  ).toBe(0);
  await page.screenshot({
    path: info.outputPath("global-voucher-disabled.png"),
    fullPage: true,
  });
});
test("Global voucher restriction appears in staff terms and current preview", async ({
  page,
}, info) => {
  await editingWidth(page);
  await page.goto(
    origin +
      "/admin/shop/synthetic-product?section=terms&method=code&restriction=mlbb-global-voucher",
  );
  await expect(
    page.getByRole("note", { name: "Account restrictions" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("global-voucher-admin-terms.png"),
    fullPage: true,
  });
  await page.goto(
    origin +
      "/admin/shop/synthetic-product?section=publication&method=code&restriction=mlbb-global-voucher",
  );
  await page.getByRole("button", { name: "Preview saved revision" }).click();
  const preview = page.getByRole("article", {
    name: "Private customer preview",
  });
  await expect(
    preview.getByRole("note", { name: "Account restrictions" }),
  ).toBeVisible();
  await expect(preview).toContainText(
    "accounts registered in Russia, Singapore, Philippines, Brazil, Malaysia and Indonesia.",
  );
  await page.screenshot({
    path: info.outputPath("global-voucher-admin-preview.png"),
    fullPage: true,
  });
});

for (const width of [320, 768, 1440]) {
  test(`FORMS217 supplier destination and edit focus at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/games/example/shop/synthetic-product");
    await toDelivery(page);
    await page.getByLabel("Player ID").fill("synthetic-player");
    await page.getByLabel("Server", { exact: true }).selectOption("eu");
    await page.getByLabel("Game password").fill("synthetic-secret");
    const checkPrice = page.getByRole("button", {
      name: "Review order",
    });
    await checkPrice.click();
    // Card #561: one labelled review row per field, masked.
    const summary = page.getByRole("region", { name: "Review your purchase" });
    await expect(
      summary.getByRole("row", { name: /^Player ID/ }),
    ).toContainText("••••er");
    await expect(summary.getByRole("row", { name: /^Server/ })).toContainText(
      "Europe",
    );
    await expect(summary).not.toContainText(
      /Game password|synthetic-player|synthetic-secret/,
    );
    await expect(page.getByLabel("Player ID")).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Review your purchase" }),
    ).toBeFocused();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("supplier-destination.png"),
      fullPage: true,
    });
    // Back returns to Delivery: its first field (Quantity is on Options now).
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page.getByLabel("Player ID")).toBeFocused();
    await expect(page.getByLabel("Player ID")).toHaveValue("synthetic-player");
  });
  test(`FORMS217 stock guidance and refreshed manual shop total at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      origin +
        "/games/example/shop/manual-product?stage=manual-expiry" +
        (width === 320 ? "&retry=1" : ""),
    );
    // R-066: the manual shop quantity is a stepper labelled "Quantity".
    const qty = page.getByLabel("Quantity", { exact: true });
    const options = page.getByRole("group", { name: "Purchase total" });
    await qty.fill("4");
    await expect(options).toContainText("Enter a whole number from 1 to 3.");
    await expect(
      page.getByRole("button", { name: "Continue", exact: true }),
    ).toBeDisabled();
    await qty.fill("1");
    await expect(options).toContainText("USD 5.25");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Where should we deliver?" }),
    ).toBeInViewport();
    await page.getByLabel("Player ID").fill("synthetic-player");
    await page.getByRole("button", { name: "Review order" }).click();
    await expect(
      page.getByRole("heading", { name: "Review your purchase" }),
    ).toBeInViewport();
    // The inline review repeats the total under its table.
    const total = page.locator(".shop-review-total");
    await expect(total).toContainText("USD 5.25");
    const reserve = page.getByRole("button", {
      name: "Continue to payment",
    });
    await page.getByRole("checkbox").check();
    await reserve.click();
    const recovery = page.getByRole("region", { name: "Reservation recovery" });
    await expect(recovery).toContainText("We couldn’t confirm your order yet.");
    await expect(recovery).not.toContainText(
      /interrupted|payment and any open case/,
    );
    if (width === 320) {
      await expect(total).toContainText("Price unavailable.");
      await expect(reserve).toBeDisabled();
      await expect(page.getByRole("checkbox")).toBeDisabled();
      await recovery.getByRole("button", { name: "Check again" }).click();
    }
    await expect(total).not.toContainText("USD 5.25");
    await expect(total).toContainText("USD 5.75");
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    // ConsentCheckbox (DESIGN §6.9): the confirm button stays enabled; without
    // the fresh consent it shows the error on the checkbox, moves focus there
    // and posts nothing (the request list below still holds one reserve).
    await expect(reserve).toBeEnabled();
    await reserve.click();
    await expect(page.getByRole("checkbox")).toBeFocused();
    await expect(page.getByRole("checkbox")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByText("Tick this box to continue.")).toBeVisible();
    expect(
      await page.evaluate(() =>
        window.nexusUIRequests
          .filter((req) => req.path.endsWith("/reserve"))
          .map((req) => req.body),
      ),
    ).toEqual([
      expect.objectContaining({
        expected_discount: "manual-sale",
        expected_amount: "525",
      }),
    ]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("manual-repriced.png"),
      fullPage: true,
    });
    await page.getByRole("checkbox").check();
    await expect(recovery).toHaveCount(0);
    await expect(reserve).toBeEnabled();
  });
}

test("FORMS217 editing a single code product returns focus to its quote action", async ({
  page,
}) => {
  await page.goto(
    origin +
      "/games/example/shop/synthetic-product?stage=fixed-price&method=code",
  );
  const checkPrice = page.getByRole("button", { name: "Review order" });
  await toDelivery(page);
  await checkPrice.click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(checkPrice).toBeFocused();
});
