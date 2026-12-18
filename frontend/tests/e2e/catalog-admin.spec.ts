import { secondaryCapture } from "./secondary-capture";
import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { enroll, fixture, signIn } from "./identity-fixtures";
import { closePurchaseReview } from "./purchase-review";
import { historySchema, listingSchema } from "../../app/catalog/model";

async function option(
  container: Locator,
  index: number,
  key: string,
  label: string,
) {
  await container
    .getByRole("button", { name: "Add option", exact: true })
    .click();
  const row = container.getByRole("group", {
    name: `Option ${String(index + 1)}`,
    exact: true,
  });
  await row.getByLabel("Option key", { exact: true }).fill(key);
  await row.getByLabel("Option label", { exact: true }).fill(label);
}
async function condition(
  container: Locator,
  legend: string,
  field: string,
  value: string,
) {
  const group = container.getByRole("group", { name: legend, exact: true });
  await group.getByLabel("Enable condition").check();
  await group.getByLabel("Condition field").selectOption(field);
  await group.getByLabel("Condition values").fill(value);
}

/**
 * The staff menu groups its modules (Work, People, Money, Catalog & shop,
 * Content, System), every group always open (DESIGN §7.3). Below 1024 the
 * menu is a sheet behind "Open navigation".
 */
async function catalogModule(page: Page, project: string, name: string) {
  if (project === "mobile" && (page.viewportSize()?.width ?? 1280) < 1024)
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
  const navigation = page.getByRole("navigation", {
    name: "Admin navigation",
    exact: true,
  });
  await expect(
    navigation.getByText("Catalog & shop", { exact: true }),
  ).toBeVisible();
  await navigation.getByRole("link", { name, exact: true }).click();
}

test("staff builds, previews, publishes and archives another game through the generic UI", async ({
  page,
  request,
  browser,
}, info) => {
  test.setTimeout(180000);
  page.setDefaultTimeout(10000);
  const slug = `synthetic-${info.project.name}-${randomUUID()}`;
  await signIn(
    page,
    request,
    fixture(info.project.name, "catalog"),
    "/admin/login",
  );
  await enroll(page);
  const couponCode =
    `SAVE-${info.project.name}-${randomUUID().slice(0, 8)}`.toUpperCase();
  // The overview's h1 is "Overview"; its board's h2 is "Operations
  // overview" (card #573).
  await expect(
    page.getByRole("heading", { level: 1, name: "Overview", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: "Operations overview",
      exact: true,
    }),
  ).toBeVisible();

  if ((page.viewportSize()?.width ?? 1280) < 768) {
    // R-088 (round 10, H1): below 768 the admin is for reading. Coupons offer
    // no create action; the catalog is built from 768.
    await catalogModule(page, info.project.name, "Coupons");
    await expect(
      page.getByText("Editing needs a larger screen.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "New coupon", exact: true }),
    ).toBeHidden();
    await page.setViewportSize({ width: 768, height: 1024 });
  }
  await catalogModule(page, info.project.name, "Coupons");
  await page.getByRole("button", { name: "New coupon", exact: true }).click();
  await page.getByLabel("Coupon code", { exact: true }).fill(couponCode);
  await page
    .getByLabel("Coupon name", { exact: true })
    .fill("Synthetic half-price coupon");
  await page.getByLabel("Enable coupon", { exact: true }).check();
  await page.getByLabel("Discount value", { exact: true }).fill("25");
  await page.getByLabel("Coupon currency", { exact: true }).selectOption("USD");
  await page.getByLabel("Eligible game slugs", { exact: true }).fill(slug);
  await page.getByRole("button", { name: "Save coupon", exact: true }).click();
  // Card #574: the visible note sits in the editor card; a hidden status
  // line outside it repeats the text for screen readers.
  await expect(
    page
      .getByRole("region", { name: "Coupon definition", exact: true })
      .getByText("Coupon saved.", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Discount value", { exact: true }).fill("50");
  await page.getByRole("button", { name: "Save coupon", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Coupon definition", exact: true })
      .getByText("Coupon saved.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Show revisions", exact: true })
    .click();
  await expect(page.getByText("Revision 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Revision 2", { exact: true })).toBeVisible();
  await secondaryCapture(page, "coupon-history", info.project.name);
  // Card #685: on mobile, secondaryCapture's restore to 768 lifts the editor
  // lock (matchMedia → `locked`) a render after CSS shows "New coupon", so
  // it fades in from its disabled colours over --dur-fast (as can the end
  // of "Show revisions" busy). axe must read settled colours (as #664).
  await expect(
    page.getByRole("button", { name: "New coupon", exact: true }),
  ).toBeEnabled();
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => {
      const end = Number(a.effect?.getComputedTiming().endTime ?? 0);
      return a.playState !== "running" || !(end <= 1000);
    }),
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `.cache/coupons-${info.project.name}.png`,
    fullPage: true,
  });
  await catalogModule(page, info.project.name, "Catalog editor");
  const installationGames = [
    ["mobile-legends", "Mobile Legends", "mlbb-1536.jpg"],
    ["world-of-warcraft", "World of Warcraft", "wow-1536.jpg"],
    ["league-of-legends", "League of Legends", "lol-1536.jpg"],
    ["valorant", "VALORANT", "valorant-1536.png"],
    ["dota-2", "Dota 2", "dota-1536.jpg"],
    ["wild-rift", "Wild Rift", "wildrift-1536.jpg"],
  ] as const;
  // AdmCatalog: the state is an inline select, the name a search that
  // applies on Enter.
  await page.getByLabel("Catalog state", { exact: true }).selectOption("draft");
  for (const [gameSlug, name, asset] of installationGames) {
    await page.getByLabel("Search catalog name or slug").fill(gameSlug);
    await page.getByLabel("Search catalog name or slug").press("Enter");
    // The catalog list is a table now (one row per game, its name the row
    // header's Edit button), not cards.
    const card = page
      .getByRole("table", { name: "Game catalogs" })
      .getByRole("row")
      .filter({
        // By the slug's own text: in the narrow card layout each cell's
        // name also carries its visible column label ("Slug /…").
        has: page.getByText(`/${gameSlug}`, { exact: true }),
      });
    await card
      .getByRole("button", { name: `Edit ${name}`, exact: true })
      .click();
    await disclosure("Game artwork and framing");
    await page.getByText("Existing artwork path", { exact: true }).click();
    await expect(
      page.getByLabel("Public asset path", { exact: true }),
    ).toHaveValue(`/catalog-assets/game-${asset}`);
    await expect(
      page.getByLabel("Customize game artwork framing"),
    ).toBeChecked();
    if (gameSlug === "mobile-legends") {
      const artwork = page.locator('.artwork-upload[data-purpose="game"]');
      await artwork
        .getByLabel("Choose a replacement image")
        .setInputFiles("tests/fixtures/proof.png");
      await artwork
        .getByRole("button", { name: "Prepare image versions", exact: true })
        .click();
      await expect(
        artwork.getByRole("button", { name: "Use this image", exact: true }),
      ).toBeEnabled();
      await artwork
        .getByRole("button", { name: "Use this image", exact: true })
        .click();
      await expect(
        page.getByLabel("Public asset path", { exact: true }),
      ).toHaveValue(/^\/api\/v1\/artwork\//);
      await expect(
        page.getByRole("slider", {
          name: "Mobile horizontal focus",
          exact: true,
        }),
      ).toHaveValue("50");
      await artwork
        .getByRole("button", {
          name: "Restore default game artwork",
          exact: true,
        })
        .click();
      await expect(
        page.getByLabel("Public asset path", { exact: true }),
      ).toHaveValue(`/catalog-assets/game-${asset}`);
      await expect(
        page.getByRole("slider", {
          name: "Mobile horizontal focus",
          exact: true,
        }),
      ).toHaveValue("85");
      await page
        .getByRole("button", { name: "Save changes", exact: true })
        .click();
      await expect(
        page.getByText("Draft saved", { exact: true }),
      ).toBeVisible();
    }
    const framing = page.locator(".artwork-framing-previews");
    await expect(framing.locator("img")).toHaveCount(2);
    for (const img of await framing.locator("img").all()) {
      await expect(img).toBeVisible();
      await expect
        .poll(() =>
          img.evaluate(
            (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
    await framing.screenshot({
      path: `.cache/installation-${gameSlug}-${info.project.name}.png`,
    });
    await page
      .getByRole("button", { name: "Close editor", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: /Catalog editor/ }),
    ).toHaveCount(0);
  }
  await page.getByLabel("Search catalog name or slug").fill("");
  await page.getByLabel("Search catalog name or slug").press("Enter");
  await page.getByLabel("Catalog state", { exact: true }).selectOption("");
  const starter = page
    .getByRole("table", { name: "Game catalogs" })
    .getByRole("row")
    .filter({
      has: page.getByText("/mobile-legends", { exact: true }),
    });
  await expect(starter).toHaveCount(1);
  if (info.project.name === "desktop") {
    const viewport = page.viewportSize();
    for (const width of [1280, 768, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await starter.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: info.outputPath(`di04-admin-identities-${String(width)}.png`),
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    if (viewport) await page.setViewportSize(viewport);
  }
  async function section(label: string) {
    // AdmCatalog: one tab row at every editing width.
    await page
      .getByRole("navigation", { name: "Catalog sections" })
      .getByRole("link", { name: label, exact: true })
      .click();
  }
  async function disclosure(label: string) {
    const summary = page
      .locator(".catalog-disclosure > .disclosure-trigger")
      .filter({ hasText: label })
      .first();
    if (
      !(await summary.evaluate((element) =>
        element.parentElement?.hasAttribute("data-open"),
      ))
    )
      await summary.click();
  }
  await starter
    .getByRole("button", { name: "Edit Mobile Legends", exact: true })
    .click();
  await section("Review & publish");
  // The starter has over 16 KiB of real configuration; exercise the bounded catalog proxy path.
  if (info.project.name === "desktop") {
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
  }
  await page
    .getByRole("button", { name: "Preview saved draft", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: /Review actual catalog data/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Publish catalog",
      exact: true,
      includeHidden: true,
    }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Close editor", exact: true }).click();
  await page
    .getByRole("button", { name: "Create a game draft", exact: true })
    .click();
  const createDialog = page.getByRole("dialog", {
    name: "Create a game draft",
  });
  await createDialog
    .getByLabel("New game name", { exact: true })
    .fill("Synthetic UI game");
  await createDialog.getByLabel("New game slug", { exact: true }).fill(slug);
  await createDialog
    .getByRole("button", { name: "Create draft", exact: true })
    .click();
  await expect(page.getByLabel("Game name", { exact: true })).toHaveValue(
    "Synthetic UI game",
  );
  await page
    .getByLabel("Game description", { exact: true })
    .fill("Isolated browser fixture — not a live offering.");
  await disclosure("Game artwork and framing");
  await page.getByText("Existing artwork path", { exact: true }).click();
  await page
    .getByLabel("Public asset path", { exact: true })
    .fill("/catalog-assets/game-placeholder.svg");
  await page
    .getByLabel("Image alternative text", { exact: true })
    .fill("Synthetic catalog artwork");
  // Invalid drafts open the actual input even when submitted from another editor section.
  await page.getByLabel("Game name", { exact: true }).fill("");
  await section("FAQ");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByLabel("Game name", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Game name", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(
    page.getByLabel("Game description", { exact: true }),
  ).toHaveValue("Isolated browser fixture — not a live offering.");
  await page.screenshot({
    path: info.outputPath("validation-catalog-hidden-section.png"),
    fullPage: true,
  });
  await page.getByLabel("Game name", { exact: true }).fill("Synthetic UI game");
  await page.getByLabel("Customize game artwork framing").check();
  await page.getByLabel("Desktop text placement").selectOption("right");
  await page.getByLabel("Desktop horizontal focus").focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByLabel("Desktop horizontal focus")).toHaveValue("1");
  await page
    .getByRole("button", { name: "Add reference catalog", exact: true })
    .click();
  const references = page.locator('[data-catalog-reference="0"]');
  await references.locator(".disclosure-trigger").first().click();
  await references.getByLabel("Catalog key", { exact: true }).fill("heroes");
  await references
    .getByLabel("Catalog label", { exact: true })
    .fill("Champions");
  await references.getByLabel("Catalog kind").selectOption("hero");
  await option(references, 0, "alpha", "Alpha");
  await option(references, 1, "beta", "Beta");
  await section("Boosting forms");
  await page.getByRole("button", { name: "Add service", exact: true }).click();
  const service = page.locator('[data-catalog-service="0"]');
  await service.locator(".disclosure-trigger").first().click();
  await service.getByLabel("Service key", { exact: true }).fill("boost");
  await service.getByLabel("Service name", { exact: true }).fill("Duo boost");
  async function addField(key: string, label: string, type: string) {
    await service
      .getByRole("button", { name: "Add field", exact: true })
      .click();
    const field = service.locator("[data-catalog-field]").last();
    await field.locator(".disclosure-trigger").first().click();
    await field.getByLabel("Field key", { exact: true }).fill(key);
    await field.getByLabel("Field label", { exact: true }).fill(label);
    if (type !== "select")
      await field.getByLabel("Field type", { exact: true }).selectOption(type);
    return field;
  }
  const mode = await addField("mode", "Play mode", "select");
  await mode.getByLabel("Required field", { exact: true }).check();
  await option(mode, 0, "solo", "Solo");
  await option(mode, 1, "duo", "Duo");
  await addField("restrict", "Single hero", "boolean");
  const hero = await addField("hero", "Hero", "select");
  await hero
    .getByLabel("Reference catalog", { exact: true })
    .selectOption("heroes");
  // Deliberate self-reference must fail publication; fixes happen through the same controls.
  await condition(hero, "Show field when", "hero", "alpha");
  await condition(hero, "Require field when", "restrict", "true");
  await addField("win_preference", "Requested win rate", "win_rate");
  const matches = await addField("matches", "Matches", "integer");
  await matches.getByLabel("Required field", { exact: true }).check();
  await matches.getByLabel("Minimum value", { exact: true }).fill("1");
  await matches.getByLabel("Maximum value", { exact: true }).fill("5");
  const server = await addField("server", "Delivery server", "select");
  await server.getByLabel("Collection stage").selectOption("order");
  await option(server, 0, "alpha", "Alpha server");
  await option(server, 1, "beta", "Beta server");
  await section("Packages");
  await page.getByRole("button", { name: "Add package", exact: true }).click();
  const pack = page.locator('[data-catalog-package="0"]');
  await pack.locator(".disclosure-trigger").first().click();
  await pack.getByLabel("Package key", { exact: true }).fill("starter");
  await pack.getByLabel("Package name", { exact: true }).fill("Starter pack");
  await pack.getByRole("button", { name: "Add variant", exact: true }).click();
  const variant = pack.getByRole("group", { name: "Variant 1", exact: true });
  await variant.getByLabel("Variant key", { exact: true }).fill("standard");
  await variant.getByLabel("Variant name", { exact: true }).fill("Standard");
  await variant.getByLabel("Pricing currency").selectOption("USD");
  await variant
    .getByLabel("Package price (USD)", { exact: true })
    .fill("12.34");
  await variant.getByLabel("Minimum delivery hours").fill("1");
  await variant.getByLabel("Maximum delivery hours").fill("3");
  await variant.getByLabel("Limit capacity").check();
  await variant.getByLabel("Available capacity").fill("2");
  for (const label of ["Play mode", "Single hero", "Matches"])
    await variant
      .getByLabel(`${label} — source`, { exact: true })
      .selectOption("fixed");
  await variant
    .getByLabel("Play mode — fixed value (required)", { exact: true })
    .selectOption("solo");
  await variant
    .getByLabel("Single hero — fixed value (required)", { exact: true })
    .selectOption("false");
  await variant
    .getByLabel("Matches — fixed value (required)", { exact: true })
    .fill("2");
  for (const label of ["Hero", "Requested win rate"])
    await variant
      .getByLabel(`${label} — source`, { exact: true })
      .selectOption("excluded");
  await variant
    .getByLabel("Delivery server — source", { exact: true })
    .selectOption("customer");
  await condition(variant, "Variant eligibility", "server", "alpha");
  await section("Game & ranks");
  await disclosure("Service descriptions and availability");
  // DI11 implements shop; availability is now publishable independently of
  // boost. The selects sit inside the disclosure opened above.
  await expect(
    page
      .getByLabel("Shop availability")
      .getByRole("option", { name: "Available", exact: true }),
  ).toHaveCount(1);
  await page.getByLabel("Boosting availability").selectOption("active");
  await page.getByLabel("Accounts availability").selectOption("paused");
  await page
    .getByLabel("Accounts unavailable reason")
    .fill("Synthetic inventory review.");
  await disclosure("Public statistics");
  await page
    .getByLabel("Allow source-based public statistics after publication")
    .check();
  await page.getByLabel("Minimum eligible records").fill("25");
  await disclosure("Public statistics");
  await page
    .getByLabel("Allow source-based public statistics after publication")
    .uncheck();
  await disclosure("Public statistics");
  await page
    .getByLabel("Allow source-based public statistics after publication")
    .check();
  await expect(page.getByLabel("Minimum eligible records")).toHaveValue("25");
  await section("Featured offers");
  await page
    .getByRole("button", { name: "Add featured offer", exact: true })
    .click();
  const promotion = page.getByRole("region", {
    name: "Featured offers",
    exact: true,
  });
  await promotion
    .getByLabel("Offer title", { exact: true })
    .fill("Synthetic featured package");
  await promotion.getByLabel("Offer type").selectOption("account");
  await expect(
    promotion.getByText("No published accounts on this page."),
  ).toBeVisible();
  const accountPath = `**/api/v1/accounts?slug=${slug}&after=*`;
  await page.route(accountPath, (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"code":"unavailable"}',
    }),
  );
  await promotion.getByLabel("Offer type").selectOption("package");
  await promotion.getByLabel("Offer type").selectOption("account");
  await expect(
    promotion.getByRole("button", { name: "Retry accounts" }),
  ).toBeVisible();
  await promotion.screenshot({
    path: info.outputPath("di03-account-selection-error.png"),
  });
  await page.unroute(accountPath);
  // Public response fixture qualifies selector recovery only. Real reserve,
  // release binding and payment boundaries are covered by TiDB tests.
  const syntheticAccount = {
    id: randomUUID(),
    release_id: randomUUID(),
    game: "Synthetic UI game",
    slug,
    state: "published",
    images: [],
    product: {
      title: "Synthetic reviewed account",
      description: "Public response fixture",
      region: "Fixture region",
      rank: "Fixture rank",
      attributes: [],
      media_ids: [],
      currency: "USD",
      amount_minor: "12345",
      sale_terms: "Approved fixture sale terms",
      transfer_requirements: "Fixture transfer requirements",
      dispute_terms: "Fixture dispute terms",
      acknowledgement_terms: "Fixture acknowledgement terms",
      dispute_hours: 48,
      delivery_min_hours: 1,
      delivery_max_hours: 24,
    },
  };
  await page.route(accountPath, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [syntheticAccount], next: "" }),
    }),
  );
  await promotion.getByRole("button", { name: "Retry accounts" }).click();
  await expect(
    promotion.getByLabel("Published account").getByRole("option", {
      name: "Synthetic reviewed account · USD 123.45",
      exact: true,
    }),
  ).toHaveCount(1);
  await promotion
    .getByLabel("Published account")
    .selectOption(syntheticAccount.id);
  await promotion.screenshot({
    path: info.outputPath("di03-account-selection-restored.png"),
  });
  await page.unroute(accountPath);
  await promotion.getByLabel("Offer type").selectOption("package");
  await promotion
    .getByLabel("Package", { exact: true })
    .selectOption("starter");
  await promotion.getByLabel("Package variant").selectOption("standard");
  await promotion
    .getByLabel("Starts at (UTC)")
    .fill(new Date(Date.now() - 60000).toISOString());
  await promotion
    .getByLabel("Ends at (UTC)")
    .fill(new Date(Date.now() + 86400000).toISOString());
  await promotion
    .getByText("Optional reviewed coupon", { exact: true })
    .click();
  await promotion.getByLabel("Coupon code", { exact: true }).fill(couponCode);
  await promotion.getByLabel("Reviewed coupon version").fill("2");
  await promotion
    .getByLabel("Also show stock left from real inventory")
    .check();
  await promotion
    .getByLabel("Include this offer when the catalog is published")
    .check();

  await section("Review & publish");
  await page.getByLabel(/I verified the actual/).check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Preview saved draft", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Publish catalog",
      exact: true,
      includeHidden: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: /Field dependencies contain a cycle/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Catalog sections" })
      .getByRole("link", { name: "Boosting forms", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.screenshot({
    path: info.outputPath("validation-catalog-nested-field.png"),
    fullPage: true,
  });
  // Locators now use stable keys because names changed during editing.
  await section("Boosting forms");
  const savedHero = service.locator('[data-catalog-field="2"]');
  const show = savedHero.getByRole("group", {
    name: "Show field when",
    exact: true,
  });
  await show.getByLabel("Condition field").selectOption("restrict");
  await show.getByLabel("Condition values").fill("true");
  await section("Review & publish");
  await page.getByLabel(/I verified the actual/).check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  await section("Price estimation");
  const pricing = page.locator("#catalog-pricing .disclosure").first();
  await pricing.locator(".disclosure-trigger").first().click();
  await pricing.getByLabel("Price evaluator").selectOption("pricing-v1");
  await pricing.getByLabel("Estimate currency").selectOption("USD");
  await pricing.getByLabel("Base price (USD)", { exact: true }).fill("1.0025");
  await pricing.getByLabel("Maximum estimate (USD)").fill("9999.99");
  await pricing
    .getByRole("button", { name: "Add price operation", exact: true })
    .click();
  const priceRule = pricing.locator('[data-price-rule="0"]');
  await priceRule.locator(".disclosure-trigger").click();
  await priceRule
    .getByLabel("Price operation", { exact: true })
    .selectOption("per_unit");
  await priceRule.getByLabel("Price per unit (USD)").fill("1.0025");
  await priceRule.getByLabel("Quantity field").selectOption("matches");
  await pricing
    .getByRole("button", { name: "Add price example", exact: true })
    .click();
  const priceCase = pricing.locator('[data-price-case="0"]');
  await priceCase.locator(".disclosure-trigger").click();
  await priceCase.getByLabel("Play mode (required)").selectOption("solo");
  await priceCase.getByLabel("Matches (required)").fill("2");
  await priceCase.getByLabel("Expected total (USD)").fill("3.00");
  await section("Review & publish");
  await page.getByLabel(/I verified the actual/).check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Preview saved draft", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Publish catalog",
      exact: true,
      includeHidden: true,
    }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", {
      name: /Expected total differs from the current pricing rules/,
    }),
  ).toBeVisible();
  await section("Price estimation");
  await priceCase.getByLabel("Expected total (USD)").fill("3.01");
  await section("Review & publish");
  await page.getByLabel(/I verified the actual/).check();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Preview saved draft", exact: true })
    .click();
  await expect(
    page.getByText("Publication checks passed.", { exact: true }),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  for (const [label, group] of [
    ["Game & ranks", references],
    ["Boosting forms", service],
    ["Packages", pack],
  ] as const) {
    await section(label);
    await group.locator(".disclosure-trigger").first().click();
  }
  await section("Review & publish");
  await page.screenshot({
    path: `.cache/catalog-editor-${info.project.name}.png`,
    fullPage: true,
  });
  await page
    .locator(".catalog-preview")
    .screenshot({ path: `.cache/catalog-preview-${info.project.name}.png` });
  const originalViewport = page.viewportSize();
  // R-088: the editor's fields show from 768, the mobile project's width.
  for (const width of info.project.name === "desktop" ? [1280, 768] : [768]) {
    await page.setViewportSize({ width, height: 900 });
    await section("Game & ranks");
    await page
      .getByRole("region", {
        name: "Service availability and public statistics",
        exact: true,
      })
      .scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("region", {
        name: "Service availability and public statistics",
        exact: true,
      })
      .screenshot({
        path: info.outputPath(`di03-catalog-${String(width)}.png`),
      });
    await page
      .getByLabel("Accounts unavailable reason")
      .scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`di03-availability-viewport-${String(width)}.png`),
      scale: "css",
    });
    await page.getByLabel("Minimum eligible records").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`di03-metrics-viewport-${String(width)}.png`),
      scale: "css",
    });
    await section("Featured offers");
    await promotion.getByLabel("Starts at (UTC)").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: info.outputPath(`di03-offer-viewport-${String(width)}.png`),
      scale: "css",
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  if (originalViewport) await page.setViewportSize(originalViewport);
  await section("Review & publish");

  await page
    .getByRole("button", { name: "Publish catalog", exact: true })
    .click();
  await expect(
    page.getByText("Catalog published.", { exact: true }),
  ).toBeVisible();
  const publicContext = await browser.newContext({
    viewport:
      info.project.name === "mobile"
        ? { width: 393, height: 851 }
        : { width: 1280, height: 900 },
  });
  const customer = await publicContext.newPage();
  try {
    await customer.goto(`http://127.0.0.1:4173/games/${slug}`);
    await expect(
      customer.getByRole("heading", { name: "Synthetic UI game", exact: true }),
    ).toBeVisible();
    // Card #560: the public hub's game band shows art only for a game with
    // owner-approved art. This synthetic game has none, so its band is the
    // h1 alone: no picture, no thumbnail, no empty box, and the catalog's
    // desktop text placement and framing apply to the editor preview only.
    const header = customer.locator(".game-band-hero");
    await expect(header).toBeVisible();
    await expect(header.locator("picture, img")).toHaveCount(0);
    await expect(customer.locator(".game-band-art")).toHaveCount(0);
    await expect(customer.locator(".game-thumbnail")).toHaveCount(0);
    await expect(customer.locator(".game-stage")).toHaveCount(0);
    expect(
      (await new AxeBuilder({ page: customer }).analyze()).violations,
    ).toEqual([]);
    // Card #560: the hub's services are whole-card links; the boosting list
    // leads with its custom boost card (04 §5.1), one service, one link.
    await customer
      .locator(".game-services")
      .getByRole("link", { name: /^Boosting/ })
      .click();
    await expect(customer).toHaveURL(new RegExp(`/games/${slug}/boosting$`));
    await customer
      .getByRole("link", { name: "Build a custom boost", exact: true })
      .click();
    await expect(customer).toHaveURL(
      new RegExp(`/games/${slug}/boosting/custom$`),
    );
    // R-062: the custom boost is three steps (Goal, Details, Review) with one
    // Continue in the summary card from 1200 px and in the bar below it.
    const advance = (name: "Continue" | "Review order") =>
      customer
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .click();
    await customer.getByLabel("Play mode (required)").selectOption("solo");
    await customer.getByLabel("Matches (required)").fill("2");
    await advance("Continue");
    // Optional estimate preferences sit on Details (R-062, PR-5).
    await expect(customer.getByLabel("Play mode (required)")).toHaveCount(0);
    // 04 §5.2: the win-rate preference is a radio-card group named by the
    // field's label (was a select).
    await customer
      .getByRole("radiogroup", { name: "Requested win rate", exact: true })
      .getByRole("radio", { name: "Between two percentages", exact: true })
      .check();
    await customer.getByLabel("Lower win rate (%)", { exact: true }).fill("80");
    await customer.getByLabel("Upper win rate (%)", { exact: true }).fill("60");
    await advance("Review order");
    await expect(
      customer.getByLabel("Upper win rate (%)", { exact: true }),
    ).toBeFocused();
    await expect(
      customer.getByLabel("Upper win rate (%)", { exact: true }),
    ).toHaveAttribute("aria-invalid", "true");
    await customer.screenshot({
      path: info.outputPath("validation-win-rate-range.png"),
      fullPage: true,
    });
    await customer.getByLabel("Lower win rate (%)", { exact: true }).fill("50");
    await expect(
      customer.getByRole("complementary", { name: "Selection summary" }),
    ).toContainText("Between 50% and 60%");
    await customer.getByLabel("Single hero").selectOption("true");
    await expect(customer.getByLabel("Hero (required)")).toBeVisible();
    await advance("Review order");
    await expect(
      customer.getByText("This field is required.", { exact: true }),
    ).toBeVisible();
    await customer.getByLabel("Hero (required)").selectOption("alpha");
    await advance("Review order");
    // Step 3 is the review dialog; "Details (go back)" (on every width; the
    // phone has no Back button) returns to Details with the choices.
    const review = customer.getByRole("dialog", {
      name: "Review your boost request",
      exact: true,
    });
    await expect(review).toContainText("Alpha");
    await review
      .getByRole("button", { name: "Details (go back)", exact: true })
      .click();
    await expect(review).toHaveCount(0);
    await customer.getByLabel("Single hero").selectOption("false");
    await expect(customer.getByLabel("Hero (required)")).toHaveCount(0);
    expect(
      (await new AxeBuilder({ page: customer }).analyze()).violations,
    ).toEqual([]);
    await expect(
      customer.getByRole("heading", {
        name: "Estimate USD 3.01",
        exact: true,
      }),
    ).toBeVisible();
    await customer.screenshot({
      path: `.cache/pricing-${info.project.name}.png`,
      fullPage: true,
    });
    // The coupon is on the Goal step, back through the stepper.
    await customer
      .getByRole("button", { name: "Goal (go back)", exact: true })
      .click();
    await customer.getByText("Add a coupon", { exact: true }).click();
    await customer.getByLabel("Coupon code (optional)").fill(couponCode);
    await expect(
      customer.getByRole("heading", {
        name: "Estimate USD 1.50",
        exact: true,
      }),
    ).toBeVisible();
    // R-061, R-062: no "Price & selections" sheet; the breakdown is a
    // disclosure in the summary card (live-estimate.spec covers its keyboard
    // and focus).
    const summary = customer.getByRole("complementary", {
      name: "Selection summary",
    });
    await summary
      .getByRole("button", { name: "Price breakdown", exact: true })
      .click();
    await expect(
      summary.getByText(/Checking a coupon doesn’t use it/),
    ).toBeVisible();
    expect(
      (await new AxeBuilder({ page: customer }).analyze()).violations,
    ).toEqual([]);

    await customer.goto(`http://127.0.0.1:4173/games/${slug}/packages/starter`);
    await expect(customer.locator(".game-buy-price")).toHaveText("USD 12.34");
    await expect(customer.getByLabel("Play mode (required)")).toHaveCount(0);
    await expect(customer.getByLabel("Matches (required)")).toHaveCount(0);
    await expect(
      customer.getByRole("region", { name: "What’s included" }),
    ).toContainText("Solo");
    // Card #560: the delivery details open in a dialog from the panel's
    // "Continue" (by id: the phone bar repeats it).
    await customer.locator("#package-buy-action").click();
    await expect(
      customer.getByRole("dialog", { name: "Your delivery details" }),
    ).toBeVisible();
    await customer
      .getByLabel("Delivery server (required)")
      .selectOption("beta");
    await customer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      customer.getByText(/not eligible for the chosen package variant/),
    ).toBeVisible();
    await customer
      .getByLabel("Delivery server (required)")
      .selectOption("alpha");
    await customer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      customer.getByRole("status").filter({
        hasText: "Selections checked. No order has been created yet.",
      }),
    ).toBeVisible();
    await closePurchaseReview(customer);
    await customer.getByText("Add a coupon", { exact: true }).click();
    await customer.getByLabel("Coupon code (optional)").fill("UNKNOWN-COUPON");
    await customer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      customer.getByRole("textbox", {
        name: "Coupon code (optional)",
        exact: true,
      }),
    ).toHaveAccessibleDescription(
      /This code is unavailable for these selections/,
    );
    await expect(
      customer.getByRole("link", {
        name: /Coupon code \(optional\): This code is unavailable for these selections/,
      }),
    ).toBeVisible();
    await customer.getByLabel("Coupon code (optional)").fill(couponCode);
    await customer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      customer.getByRole("heading", {
        name: "Estimate USD 6.17",
        exact: true,
      }),
    ).toBeVisible();
    await customer.screenshot({
      path: `.cache/catalog-package-${info.project.name}.png`,
      fullPage: true,
    });
    expect(
      (await new AxeBuilder({ page: customer }).analyze()).violations,
    ).toEqual([]);
    expect(
      await customer.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await section("Packages");
    await pack.locator(".disclosure-trigger").first().click();
    await page.getByLabel("Package price (USD)", { exact: true }).fill("15.00");
    await section("Review & publish");
    await page.getByLabel(/I verified the actual/).check();
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    await customer.reload();
    await expect(customer.locator(".game-buy-price")).toHaveText("USD 12.34");
    await page
      .getByRole("button", { name: "Preview saved draft", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publish catalog", exact: true })
      .click();
    await expect(
      page.getByText("Catalog published.", { exact: true }),
    ).toBeVisible();
    // The already-open old configuration fails with a conflict instead of mixing prices.
    await customer.locator("#package-buy-action").click();
    await customer
      .getByLabel("Delivery server (required)")
      .selectOption("alpha");
    await customer
      .getByRole("button", { name: "Review order", exact: true })
      .click();
    await expect(
      customer.getByText(/This catalog changed or is unavailable/),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "View release history", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Published history" }),
    ).toBeVisible();
    const listing = listingSchema.parse(
      await (await page.request.get("/api/v1/admin/catalog/games")).json(),
    );
    const game = listing.games.find((item) => item.slug === slug);
    expect(game).toBeDefined();
    if (!game) throw new Error("Missing published fixture");
    const history = historySchema.parse(
      await (
        await page.request.get(`/api/v1/admin/catalog/games/${game.id}/history`)
      ).json(),
    );
    expect(
      history.releases.map(
        (release) =>
          release.configuration.packages[0]?.variants[0]?.amount_minor,
      ),
    ).toEqual(["1500", "1234"]);
    await customer.reload();
    await expect(customer.locator(".game-buy-price")).toHaveText("USD 15.00");
    // Maintenance is a card beside the game fields (AdmCatalog).
    await section("Game & ranks");
    await page
      .getByRole("button", { name: "Pause ordering", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Resume ordering", exact: true }),
    ).toBeVisible();
    await customer.reload();
    // Card #560: a paused package offers no "Continue" to its delivery
    // details (so no order form) and says it is unavailable.
    await expect(
      customer.getByRole("button", { name: "Continue", exact: true }),
    ).toHaveCount(0);
    await expect(
      customer.getByRole("button", {
        name: "Review order",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      customer.locator(".game-buy").getByText(/Currently unavailable\./),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Archive game", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Restore as paused", exact: true }),
    ).toBeVisible();
    expect((await customer.reload())?.status()).toBe(404);
  } finally {
    await publicContext.close();
  }
});
