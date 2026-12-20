import { integratedCapture, measuredInteraction } from "./integrated-capture";
import { secondaryCapture } from "./secondary-capture";
import { authURL } from "./identity-fixtures";
import { qualifyOrderWorkspace } from "./order-workspace-journey";
import { closePurchaseReview } from "./purchase-review";
import { availabilityJourney } from "./availability-journey";
import { randomUUID } from "node:crypto";
import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, enroll, fixture } from "./identity-fixtures";
import { sessionSchema } from "../../app/identity/api";
import {
  emptyConfiguration,
  emptyField,
  draftSchema,
} from "../../app/catalog/model";
import { detailSchema } from "../../app/orders/model";
async function api(page: Page, path: string, body: unknown) {
  const session = sessionSchema.parse(
    await (await page.request.get(authURL(page, "session"))).json(),
  );
  const response = await page.request.post("/api/v1" + path, {
    data: body,
    headers: {
      Origin: "http://127.0.0.1:4173",
      "X-CSRF-Token": session.csrf_token,
    },
  });
  expect(response.ok(), `${path}: HTTP ${String(response.status())}`).toBe(
    true,
  );
  return response.json() as Promise<unknown>;
}
/** R-013: returning to a customer page re-reads it (visibilitychange). */
async function returnToTab(page: Page) {
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}
test("customers submit, revise, accept, cancel and reorder; staff issues immutable quotes", async ({
  page,
  browser,
  request,
}, info) => {
  test.setTimeout(150000);
  await signIn(
    page,
    request,
    fixture(info.project.name, "orderadmin"),
    "/admin/login",
  );
  await enroll(page);
  const slug = `order-${info.project.name}-${randomUUID()}`,
    config = emptyConfiguration("Order journey game");
  config.name = "Order journey game";
  config.reviewed = true;
  config.services = [
    {
      key: "boost",
      name: "Rank boost",
      description: "Synthetic test service",
      evaluator: "manual-review-v1",
      fields: [
        {
          ...emptyField("mode"),
          key: "mode",
          label: "Play mode",
          type: "select",
          stage: "estimate",
          required: true,
          options: [
            { key: "solo", label: "Solo", units: 0 },
            { key: "duo", label: "Duo", units: 0 },
          ],
          reference: "",
          help: "",
          unit: "",
          min: "",
          max: "",
          step: "",
          max_length: 0,
        },
        {
          ...emptyField("note"),
          key: "note",
          label: "Ordinary instructions",
          type: "short_text",
          stage: "order",
          required: false,
          options: [],
          reference: "",
          help: "Do not enter credentials.",
          unit: "",
          min: "",
          max: "",
          step: "",
          max_length: 100,
        },
      ],
      rules: [],
    },
  ];
  config.services[0]?.fields.push({
    ...emptyField("screenshot"),
    label: "Rank screenshot",
    type: "attachment",
    stage: "order",
  });
  config.packages = [
    {
      key: "starter",
      name: "Starter pack",
      description: "Synthetic fixed pack",
      service: "boost",
      variants: [
        {
          key: "standard",
          name: "Standard",
          currency: "USD",
          amount_minor: "1234",
          capacity: 2,
          delivery_min_hours: 1,
          delivery_max_hours: 24,
          preset_answers: { mode: "solo" },
          required_fields: ["note"],
          excluded_fields: ["screenshot"],
        },
      ],
    },
  ];
  const draft = draftSchema.parse(
    await api(page, "/admin/catalog/games", { slug, configuration: config }),
  );
  const published = draftSchema.parse(
    await api(page, `/admin/catalog/games/${draft.id}/publish`, {
      revision: draft.revision,
    }),
  );
  expect(published.published).toBe(true);
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    viewport: info.project.use.viewport ?? null,
  });
  const buyer = await context.newPage();
  try {
    await buyer.goto(`/games/${slug}/boosting/custom`);
    await buyer.getByLabel("Play mode (required)").selectOption("duo");
    await buyer.getByRole("button", { name: "Continue" }).click();
    await buyer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      buyer.getByRole("link", { name: "Sign in to continue" }),
    ).toBeVisible();
    await closePurchaseReview(buyer);
    await buyer
      .getByLabel("Ordinary instructions")
      .fill("Private text must not survive sign-in");
    await buyer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await buyer.getByRole("link", { name: "Sign in to continue" }).click();
    // D15 (round 33 race): the /login the click opened keeps its exact
    // returnTo once the page has settled; nothing from the configurator
    // rewrites it (it was lost to `/login?step=details` in about 9 of 23).
    const returnTo = `/games/${slug}/boosting/custom?step=review`;
    await expect(
      buyer.getByLabel("Email address", { exact: true }),
    ).toBeVisible();
    await buyer.waitForLoadState("networkidle");
    expect(new URL(buyer.url()).pathname).toBe("/login");
    expect(new URL(buyer.url()).searchParams.get("returnTo")).toBe(returnTo);
    const entry = buyer.url();
    await signIn(buyer, request, fixture(info.project.name, "orders"), entry);
    // Sign-in returns to the configurator itself. R-044: with the private
    // text gone it shows Goal and drops `?step`, so the path is what's asserted.
    await expect(buyer).toHaveURL(
      (url) => url.pathname === `/games/${slug}/boosting/custom`,
    );
    // The private text is gone, so sign-in returns to the form, not the review.
    await expect(buyer.locator("dialog.purchase-review[open]")).toHaveCount(0);
    await expect(buyer.getByLabel("Play mode (required)")).toHaveValue("duo");
    await buyer.getByRole("button", { name: "Continue" }).click();
    await expect(buyer.getByLabel("Ordinary instructions")).toHaveValue("");
    await expect(
      buyer.getByRole("region", { name: "Submit order" }),
    ).toHaveCount(0);
    await buyer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      buyer.getByLabel("I accept the order terms and ask for a price."),
    ).not.toBeChecked();
    // Without the tick the request is refused at the box and never sent.
    await buyer
      .getByRole("button", { name: "Request a quote", exact: true })
      .click();
    await expect(
      buyer.getByText(
        "Tick this to accept the order terms and request a quote.",
      ),
    ).toBeVisible();
    await expect(buyer).not.toHaveURL(/request=/);
    await buyer.goto(`/games/${slug}/boosting/custom`);
    await buyer.getByLabel("Play mode (required)").selectOption("solo");
    await expect(
      buyer.getByRole("complementary", { name: "Selection summary" }),
    ).toContainText("Solo");
    await accessible(buyer);
    await expect(
      buyer.getByRole("region", { name: "Page motion" }),
    ).toHaveCount(0);
    await buyer.emulateMedia({ reducedMotion: "reduce" });
    // DESIGN §10.2: the motion state is on <html> (was .experience "reduced").
    await expect(buyer.locator("html")).toHaveAttribute(
      "data-motion",
      "reduce",
    );
    await buyer.getByRole("button", { name: "Continue" }).click();
    await expect(buyer.getByLabel("Play mode (required)")).toHaveCount(0);
    await expect(
      buyer.getByRole("complementary", { name: "Selection summary" }),
    ).toContainText("Solo");
    await buyer
      .getByLabel("Ordinary instructions")
      .fill("Keep this ordinary note on the original order only");
    await expect(
      buyer.getByRole("complementary", { name: "Selection summary" }),
    ).not.toContainText("Keep this ordinary note");
    await buyer
      .locator(".disclosure-trigger")
      .filter({ hasText: "Rank screenshot (optional)" })
      .click();
    await buyer
      .getByLabel("Choose rank screenshot")
      .setInputFiles("tests/fixtures/proof.png");
    await expect(
      buyer.getByRole("button", { name: "Review order", exact: true }),
    ).toBeDisabled();
    await buyer
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await expect(
      buyer.getByText("Image checked and ready to send."),
    ).toBeVisible();
    await expect(
      buyer.getByRole("button", { name: "Review order", exact: true }),
    ).toBeEnabled();
    await accessible(buyer);
    await buyer.screenshot({
      path: `.cache/di05-intake-${info.project.name}.png`,
      fullPage: true,
    });
    await buyer.evaluate(() => {
      window.scrollTo(0, 0);
    });
    await buyer.screenshot({
      path: `.cache/r03-estimator-${info.project.name}.png`,
      fullPage: true,
    });
    // Card #560: the configurator's favourite is a text button at the end of
    // its crumbs row.
    const crumbsRow = buyer.locator(".configurator-crumbs");
    await crumbsRow
      .getByRole("button", { name: "Save to favorites", exact: true })
      .click();
    await expect(
      crumbsRow.getByRole("button", { name: "Saved to favorites" }),
    ).toBeVisible();
    await buyer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await buyer
      .getByLabel("I accept the order terms and ask for a price.")
      .check();
    // Persist the order but lose its response, then recover after a full reload.
    await buyer.route(
      "**/api/v1/orders",
      async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        expect(route.request().postDataJSON()).toMatchObject({
          answers: { screenshot: [expect.any(String)] },
        });
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        await expect(
          buyer.getByRole("region", { name: "Interrupted request" }),
        ).toHaveCount(0);
        await route.abort("failed");
      },
      { times: 1 },
    );
    await buyer
      .getByRole("button", { name: "Request a quote", exact: true })
      .click();
    await expect(buyer).toHaveURL(/request=[a-f0-9-]+/);
    await expect(
      buyer.getByRole("heading", { name: "Your request was saved" }),
    ).toBeVisible();
    await buyer.reload();
    await expect(
      buyer.getByRole("heading", { name: "Your request was saved" }),
    ).toBeVisible();
    await expect(
      buyer.getByRole("heading", { name: "Your request was saved" }),
    ).toBeFocused();
    await buyer.screenshot({
      path: `.cache/di05-recovery-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(buyer);
    await buyer.getByRole("link", { name: "View your saved order" }).click();
    await expect(buyer).toHaveURL(/\/orders\/[a-f0-9-]+$/);
    const orderID = buyer.url().split("/").at(-1);
    if (!orderID) throw new Error("Missing order");
    // R-077: the h1 names the product; the game is in the meta line, beside
    // the one status pill (round 8, F3).
    await expect(
      buyer.getByRole("heading", { level: 1, name: "Rank boost", exact: true }),
    ).toBeVisible();
    await expect(buyer.locator(".op-order-meta")).toContainText(
      "Order journey game",
    );
    await expect(buyer.locator(".op-order-meta .list-pill")).toHaveText(
      "Submitted",
    );
    // Card #566 (DESIGN §6.5): the filled step under way is the current one.
    await expect(buyer.locator('.op-steps [aria-current="step"]')).toHaveText(
      "2Price accepted",
    );
    // DESIGN §10.2: the motion state is on <html> (was .experience "reduced").
    await expect(buyer.locator("html")).toHaveAttribute(
      "data-motion",
      "reduce",
    );
    await buyer.screenshot({
      path: `.cache/r03-order-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(buyer);
    const buyerSession = sessionSchema.parse(
      await (await buyer.request.get(authURL(buyer, "session"))).json(),
    );
    // R-088 (round 10, H1): below 768 the admin hides row action menus and
    // every edit entry; staff act from 768 for the rest of this journey.
    if ((page.viewportSize()?.width ?? 1280) < 768)
      await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(
      `/admin/media?customer=${buyerSession.user?.id ?? ""}&state=ready`,
    );
    // Card #573: the source record is a link in the row's Attachment cell.
    await page
      .getByRole("link", { name: "View source order", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/admin/orders/${orderID}\\?section=request`),
    );
    await secondaryCapture(page, "intake-source-order", info.project.name);
    await page
      .getByRole("link", { name: "Messages & proof", exact: true })
      .click();
    // The record's back link (arrow icon + "Media"), not the menu's Media.
    await page
      .locator(".record-heading")
      .getByRole("link", { name: "Media", exact: true })
      .click();
    await expect(page).toHaveURL(/\/admin\/media\?.*state=ready/);
    await page.goto("/admin/orders");
    await page.getByLabel("Search game or full order ID").fill(orderID);
    // LISTS232 ListFilters: the search has its own "Search" button; "Filter
    // orders" names the filters dialog.
    await page.getByRole("button", { name: "Search", exact: true }).click();
    // The queue row's link names the short reference ("Order 1a2b3c4d").
    await page
      .getByRole("link", { name: `Order ${orderID.slice(0, 8)}`, exact: true })
      .click();
    await page
      .getByRole("link", { name: "Request & decisions", exact: true })
      .click();
    await page
      .getByLabel("Customer-visible explanation")
      .fill("Please select duo before review.");
    await secondaryCapture(page, "request-decisions", info.project.name);
    await integratedCapture(
      page,
      `request-decisions-${info.project.name}`,
      page.getByRole("button", { name: "Request clarification", exact: true }),
    );
    await page
      .getByRole("button", { name: "Request clarification", exact: true })
      .click();
    await expect(page.locator(".record-status .status")).toHaveText(
      "Needs information",
    );
    // R-013: the customer order has no Refresh control; it re-reads when
    // the visitor returns to the tab (and every 30 s).
    await returnToTab(buyer);
    await expect(
      buyer.getByText("Please select duo before review.", { exact: true }),
    ).toBeVisible();
    await buyer
      .getByRole("button", { name: "Revise request", exact: true })
      .click();
    await buyer.getByLabel("Play mode (required)").selectOption("duo");
    await buyer
      .getByRole("button", { name: "Check selections", exact: true })
      .click();
    await buyer
      .getByRole("button", { name: "Save revised request", exact: true })
      .click();
    // R-077: the h1 names the product; the game is in the meta line, beside
    // the one status pill (round 8, F3).
    await expect(
      buyer.getByRole("heading", { level: 1, name: "Rank boost", exact: true }),
    ).toBeVisible();
    await expect(buyer.locator(".op-order-meta")).toContainText(
      "Order journey game",
    );
    await expect(buyer.locator(".op-order-meta .list-pill")).toHaveText(
      "Submitted",
    );
    await page
      .getByRole("button", { name: "Refresh order", exact: true })
      .click();
    async function quote(amount: string, reason: string) {
      await page
        .getByRole("link", { name: "Quote & agreement", exact: true })
        .click();
      await page.getByLabel("Pre-discount price").fill(amount);
      await page.getByLabel("Quote currency").selectOption("USD");
      await page
        .getByLabel("Agreed scope", { exact: true })
        .fill("Reviewed duo boost");
      await page.getByLabel("Quote explanation").fill(reason);
      await measuredInteraction(
        page,
        `admin-quote-${info.project.name}`,
        async () => {
          await page
            .getByRole("button", { name: "Preview quote", exact: true })
            .click();
          await expect(
            page.getByLabel(
              "I reviewed the customer-visible price, scope, deadline and terms",
            ),
          ).toBeVisible();
        },
      );
      await integratedCapture(
        page,
        `admin-quote-${info.project.name}`,
        page.getByLabel(
          "I reviewed the customer-visible price, scope, deadline and terms",
        ),
      );
      await page
        .getByLabel(
          "I reviewed the customer-visible price, scope, deadline and terms",
        )
        .check();
      await page
        .getByRole("button", { name: "Issue quote", exact: true })
        .click();
    }
    await quote("20.00", "Initial reviewed scope");
    await expect(
      page.getByRole("heading", { name: "Current quote · revision 1" }),
    ).toBeVisible();
    await quote("22.00", "Updated scope confirmed");
    await expect(
      page.getByRole("heading", { name: "Current quote · revision 2" }),
    ).toBeVisible();
    await accessible(page);
    // R-013: the customer order has no Refresh control; it re-reads when
    // the visitor returns to the tab (and every 30 s).
    await returnToTab(buyer);
    await expect(
      buyer.getByRole("heading", { name: "Current quote · revision 2" }),
    ).toBeVisible();
    await buyer
      .getByRole("button", {
        name: "Accept quote",
        exact: true,
      })
      .click();
    await expect(
      buyer.getByLabel("I accept this quote and its terms"),
    ).toBeFocused();
    await buyer.getByLabel("I accept this quote and its terms").check();
    await buyer
      .getByRole("button", {
        name: "Accept quote",
        exact: true,
      })
      .click();
    // Accepting the price goes straight to paying for it.
    await expect(buyer).toHaveURL(/\/orders\/[a-f0-9-]+\/payment$/);
    // Card #566: the pay card's first heading takes focus.
    await expect(
      buyer.getByRole("heading", { name: "Price details", exact: true }),
    ).toBeFocused();
    await buyer
      .getByRole("navigation", { name: "Order sections", exact: true })
      .getByRole("link", { name: "Overview", exact: true })
      .click();
    await buyer
      .locator(
        '[data-order-section="Accepted agreement"] > .disclosure-trigger',
      )
      .click();
    await expect(
      buyer.getByRole("heading", { name: "Accepted agreement", exact: true }),
    ).toBeVisible();
    await expect(
      buyer.getByRole("region", { name: "Accepted agreement" }),
    ).toContainText("USD 22.00");
    const accepted = detailSchema.parse(
      await (await buyer.request.get(`/api/v1/orders/${orderID}`)).json(),
    );
    expect(accepted.contract?.payment_state).toBe("unissued");
    expect(accepted.order.state).toBe("awaiting_payment");
    await accessible(buyer);
    await page.screenshot({
      path: `.cache/admin-order-${info.project.name}.png`,
      fullPage: true,
    });
    await buyer.screenshot({
      path: `.cache/order-${info.project.name}.png`,
      fullPage: true,
    });
    await buyer.getByText("Selections & reorder", { exact: true }).click();
    await buyer
      .getByRole("button", {
        name: "Reorder with current catalog",
        exact: true,
      })
      .click();
    await expect(buyer.getByLabel("Ordinary instructions")).toHaveValue("");
    await expect(buyer.getByLabel("Play mode (required)")).toHaveValue("duo");
    await buyer.getByText("Cancel this unpaid order", { exact: true }).click();
    await buyer
      .getByRole("button", { name: "Cancel unpaid order", exact: true })
      .click();
    // R-077: the h1 names the product; the game is in the meta line, beside
    // the one status pill (round 8, F3).
    await expect(
      buyer.getByRole("heading", { level: 1, name: "Rank boost", exact: true }),
    ).toBeVisible();
    await expect(buyer.locator(".op-order-meta")).toContainText(
      "Order journey game",
    );
    await expect(buyer.locator(".op-order-meta .list-pill")).toHaveText(
      "Cancelled",
    );
    // Hold application scripts to reproduce a slow first load: server-rendered
    // controls must remain disabled instead of accepting choices React loses.
    let resumeScripts = () => {};
    const scriptsReady = new Promise<void>((resolve) => {
      resumeScripts = resolve;
    });
    const holdScripts = async (route: Route) => {
      await scriptsReady;
      await route.continue();
    };
    await buyer.route("**/assets/*.js", holdScripts);
    try {
      await buyer.goto(`/games/${slug}/packages/starter`, {
        waitUntil: "commit",
      });
      // Card #560: a package that needs delivery details shows "Continue"
      // in its price panel. It is a plain type="button" outside any form,
      // disabled until React loads, so it can submit nothing; the details
      // form opens in a dialog after hydration, so no delivery field and no
      // "Review order" is in the server-rendered page.
      const proceed = buyer.locator("#package-buy-action");
      await expect(proceed).toBeVisible();
      await expect(proceed).toHaveRole("button");
      await expect(proceed).toHaveText("Continue");
      await expect(proceed).toHaveAttribute("type", "button");
      await expect(proceed).toBeDisabled();
      // The phone bar's Continue is a plain link to the panel until React
      // loads, so it never looks ready while doing nothing (N4).
      await expect(
        buyer.locator(".package-action-bar a[href='#package-buy-action']"),
      ).toHaveCount(1);
      await expect(buyer.locator(".package-action-bar button")).toHaveCount(0);
      expect(await proceed.evaluate((node) => node.closest("form"))).toBeNull();
      await expect(buyer.locator(".dynamic-form")).toHaveCount(0);
      await expect(
        buyer.getByLabel("Ordinary instructions (required)"),
      ).toHaveCount(0);
      await expect(buyer.getByLabel("Play mode (required)")).toHaveCount(0);
      await expect(
        buyer.getByRole("button", {
          name: "Review order",
          exact: true,
        }),
      ).toHaveCount(0);
      await buyer
        .locator(".game-buy")
        .screenshot({ path: info.outputPath("package-preparing.png") });
    } finally {
      resumeScripts();
    }
    // The phone bar repeats "Continue" (A1), so the panel's is named by id.
    await expect(buyer.locator("#package-buy-action")).toBeEnabled();
    // A plain unroute hands requests still in the handler back to Playwright,
    // and the handler's continue then fails with "Route is already handled";
    // "wait" lets every active handler finish first (#609). The earlier
    // { times: 1 } orders route is already used up.
    await buyer.unrouteAll({ behavior: "wait" });
    await buyer.locator("#package-buy-action").click();
    await expect(
      buyer.getByRole("dialog", { name: "Your delivery details" }),
    ).toBeVisible();
    await expect(
      buyer.getByLabel("Ordinary instructions (required)"),
    ).toBeEnabled();
    await buyer
      .getByLabel("Ordinary instructions (required)")
      .fill("Synthetic delivery instructions");
    await expect(buyer.getByLabel("Play mode (required)")).toHaveCount(0);
    await expect(
      buyer.getByRole("region", { name: "What’s included" }),
    ).toContainText("Solo");
    // F-04 (art director, rounds 23 and 24): a package's price card carries
    // the price; the "Your package" summary appears only once a coupon has
    // priced it here, so there is no Selection summary on this page.
    await expect(
      buyer.getByRole("complementary", { name: "Selection summary" }),
    ).toHaveCount(0);
    await expect(buyer.locator(".game-buy .game-buy-price")).toContainText(
      "USD 12.34",
    );
    // The ordinary instructions stay in their field, never echoed as page text.
    await expect(
      buyer.getByText("Synthetic delivery instructions"),
    ).toHaveCount(0);
    await buyer
      .locator(".dynamic-form")
      .screenshot({ path: info.outputPath("package-ready.png") });
    await buyer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await buyer.getByLabel("I accept the order terms and this price.").check();
    await buyer
      .getByRole("button", { name: "Continue to payment", exact: true })
      .click();
    // Confirming the order goes straight to paying for it.
    await expect(buyer).toHaveURL(/\/orders\/[a-f0-9-]+\/payment$/);
    // Card #566: the pay card's first heading takes focus.
    await expect(
      buyer.getByRole("heading", { name: "Price details", exact: true }),
    ).toBeFocused();
    await buyer
      .getByRole("navigation", { name: "Order sections", exact: true })
      .getByRole("link", { name: "Overview", exact: true })
      .click();
    await buyer
      .locator(
        '[data-order-section="Accepted agreement"] > .disclosure-trigger',
      )
      .click();
    await expect(
      buyer.getByRole("region", { name: "Accepted agreement" }),
    ).toContainText("USD 12.34");
    await buyer.goto("/orders");
    await expect(buyer.locator(".op-rows li")).toHaveCount(2);
    // Card #566 (canvas Orders): the product, then the status pill and price.
    const fixedPackageOrder = buyer
      .locator(".op-rows li")
      .filter({ hasText: "Starter pack" })
      .filter({ hasText: "Awaiting payment" });
    await expect(fixedPackageOrder).toHaveCount(1);
    await expect(fixedPackageOrder.locator(".op-row-price .money")).toHaveText(
      "USD 12.34",
    );
    // An unpaid order opens on its payment.
    await expect(fixedPackageOrder.getByRole("link")).toHaveAttribute(
      "href",
      /\/orders\/[a-f0-9-]+\/payment$/,
    );
    await buyer.screenshot({
      path: `.cache/r03-orders-${info.project.name}.png`,
      fullPage: true,
    });
    await accessible(buyer);
    await qualifyOrderWorkspace(buyer, info.project.name);
    // Card #565 (Account board): with orders, the work and the rail.
    await buyer.goto("/account");
    await expect(
      buyer.getByRole("heading", { name: "Wallet", exact: true }),
    ).toBeVisible();
    await expect(
      buyer.getByRole("complementary", { name: "Wallet and updates" }),
    ).toBeVisible();
    await accessible(buyer);
    await buyer.goto("/favorites");
    // Card #565 (Favorites board): the item's own name, then "Game · Kind".
    await expect(
      buyer.getByRole("link", { name: "Rank boost", exact: true }),
    ).toBeVisible();
    await expect(
      buyer.getByText("Order journey game · Boosting", { exact: true }),
    ).toBeVisible();
    await accessible(buyer);
    await buyer
      .getByRole("button", { name: "Remove Rank boost", exact: true })
      .click();
    await expect(buyer.getByText(/No saved offers yet/)).toBeVisible();
    await availabilityJourney(
      page,
      buyer,
      browser,
      request,
      published,
      fixture(info.project.name, "orders"),
      info.project.name,
    );
    const strangerContext = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
    });
    try {
      const stranger = await strangerContext.newPage();
      await signIn(stranger, request, fixture(info.project.name, "orderother"));
      await expect(
        stranger.getByRole("heading", { name: "Your account", level: 1 }),
      ).toBeVisible();
      expect(
        (await stranger.request.get(`/api/v1/orders/${orderID}`)).status(),
      ).toBe(404);
      expect(
        (
          await stranger.request.get(`/api/v1/admin/orders/${orderID}`)
        ).status(),
      ).toBe(401);
    } finally {
      await strangerContext.close();
    }
  } finally {
    await context.close();
  }
});
