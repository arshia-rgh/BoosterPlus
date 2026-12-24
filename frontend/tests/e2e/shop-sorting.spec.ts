import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // A private dependency cache: specs running in parallel never re-optimise
    // each other's fixture.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-shop-sorting-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/shop-sorting", import.meta.url)),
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
// Card #561 (canvas Shop board): each tile shows its item picture.
const pictures = ".shop-tile-media img:not(.shop-region-badge img)";
test("streamed products keep controls visible and avoid a second hydration request", async ({
  page,
}, info) => {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(origin + "/games/example/shop?stream=1&q=loading", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("searchbox", { name: "Search shop" }),
    ).toBeVisible();
    await expect(page.getByText("Loading available products…")).toBeVisible();
    await expect(
      page.getByRole("search", { name: "Shop filters" }),
    ).toBeVisible();
    // Skeleton tiles hold the grid's place, with no picture requests.
    await expect(page.locator(".shop-tile-skeleton")).toHaveCount(4);
    await expect(page.locator(pictures)).toHaveCount(0);
    await expect(page.locator("body")).toHaveAttribute("data-shop-reads", "1");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`stream-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page.getByRole("link", { name: "Next products" }).click();
  await expect(page).toHaveURL(/after=fixture-next/);
  await expect(page.locator(".shop-tile h3").first()).toHaveText(
    "50 Diamonds · Indonesia",
  );
  await page.goBack();
  await expect(page.locator(".shop-tile h3").first()).toHaveText(
    "55 Diamonds · Global",
  );
});
test("streaming failure retains the explicit retry instead of an empty catalog", async ({
  page,
}) => {
  await page.goto(origin + "/games/example/shop?stream=1&q=error");
  await expect(page.getByRole("button", { name: "Retry shop" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /No (matching|products)/ }),
  ).toHaveCount(0);
  const before = Number(
    await page.locator("body").getAttribute("data-shop-reads"),
  );
  await page.getByRole("button", { name: "Retry shop" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-shop-reads",
    String(before + 1),
  );
});
test("default, filters, all sorts and product return keep context", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/shop");
  const sort = page.getByLabel("Sort", { exact: true });
  await expect(sort).toHaveValue("diamonds_asc");
  await expect(page.locator(".shop-tile h3").first()).toHaveText(
    "55 Diamonds · Global",
  );
  // Canvas Shop board: the item's own art, contained on the game glow; an
  // item with only the shared game art shows its cut-out instead.
  await expect(
    page.locator(".shop-tile").first().locator(".shop-item-own-art"),
  ).toBeVisible();
  await expect(
    page
      .locator(".shop-tile")
      .filter({ hasText: "275 Diamonds · Global" })
      .locator(".shop-item-cutout"),
  ).toHaveAttribute("data-picture", "diamonds-tier2");
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(sort).toBeVisible();
    // The region pill sits top left on the picture.
    const pill = page.locator(".shop-tile-region").first();
    await expect(pill.locator('svg[data-region="global"]')).toBeVisible();
    const media = await page.locator(".shop-tile-media").first().boundingBox();
    const pillBox = await pill.boundingBox();
    expect(
      media &&
        pillBox &&
        pillBox.x >= media.x &&
        pillBox.x - media.x <= 16 &&
        pillBox.y - media.y <= 16,
    ).toBe(true);
    const price = page
      .locator(".shop-tile .shop-published-price strong")
      .first();
    await expect(price).toBeVisible();
    await expect(price).not.toContainText("From");
    // Money is weight 600, the heaviest weight in use (DESIGN §2.2).
    expect(
      Number(await price.evaluate((el) => getComputedStyle(el).fontWeight)),
    ).toBe(600);
    // Four columns from 768, two on phones (canvas Shop board).
    const columns = await page
      .locator(".shop-tiles")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      );
    expect(columns).toBe(width >= 768 ? 4 : 2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`browse-${String(width)}.png`),
      fullPage: true,
    });
  }
  for (const [order, first] of [
    ["diamonds_desc", "275 Diamonds · Global"],
    ["price_asc", "5 Diamonds · Indonesia"],
    ["price_desc", "Elite Bundle · Indonesia"],
    ["diamonds_asc", "55 Diamonds · Global"],
  ]) {
    await sort.selectOption(order ?? "");
    await expect(page.locator(".shop-tile h3").first()).toHaveText(first ?? "");
  }
  await page.getByLabel("Region", { exact: true }).selectOption("Indonesia");
  await sort.selectOption("diamonds_desc");
  await expect(page.locator(".shop-tile h3").first()).toHaveText(
    "50 Diamonds · Indonesia",
  );
  await page
    .getByRole("link", { name: "50 Diamonds · Indonesia", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Shop", exact: true })
    .click();
  await expect(page.getByLabel("Region", { exact: true })).toHaveValue(
    "Indonesia",
  );
  await expect(sort).toHaveValue("diamonds_desc");
  // Product type is the segmented control above the filters.
  await page.getByRole("button", { name: "Bundles", exact: true }).click();
  await expect(page).toHaveURL(/category=Bundles/);
  await expect(page.locator(".shop-tile h3").first()).toHaveText(
    "Elite Bundle · Indonesia",
  );
});
test("pagination preserves sorting and changing it resets the page", async ({
  page,
}) => {
  await page.goto(origin + "/games/example/shop?sort=price_asc");
  await page.getByRole("link", { name: "Next products" }).click();
  await expect(page).toHaveURL(/sort=price_asc.*after=fixture-next/);
  await page.getByLabel("Sort", { exact: true }).selectOption("diamonds_desc");
  await expect(page).not.toHaveURL(/after=/);
  await expect(page.locator(".shop-tile h3").first()).toHaveText(
    "275 Diamonds · Global",
  );
  await page.goBack();
  await expect(page.getByLabel("Sort", { exact: true })).toHaveValue(
    "price_asc",
  );
});
test("empty, loading and retry retain the sort control", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/shop?q=missing&sort=price_desc");
  await expect(
    page.getByRole("heading", { name: "No matching products" }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("empty.png"), fullPage: true });
  // Clear filters resets the search and filters, not the order.
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).not.toHaveURL(/q=missing/);
  await expect(page.locator(".shop-tile h3").first()).toBeVisible();
  await expect(page.getByLabel("Sort", { exact: true })).toHaveValue(
    "price_desc",
  );
  await page.goto(origin + "/games/example/shop?q=error&sort=price_desc");
  await expect(page.getByRole("button", { name: "Retry shop" })).toBeVisible();
  await expect(page.getByLabel("Sort", { exact: true })).toHaveValue(
    "price_desc",
  );
  await page.screenshot({ path: info.outputPath("error.png"), fullPage: true });
  await page.goto(origin + "/games/example/shop?q=loading&sort=price_desc");
  await expect(page.getByText("Loading available products…")).toBeVisible();
  await expect(page.getByLabel("Sort", { exact: true })).toHaveValue(
    "price_desc",
  );
  await expect(page.locator(".shop-tile-skeleton")).toHaveCount(4);
});

test("search drafts, keyboard order and image loading stay clear", async ({
  page,
}, info) => {
  let releaseImages = () => {};
  const imagesReady = new Promise<void>((resolve) => {
    releaseImages = resolve;
  });
  await page.route("**/catalog-assets/**", async (route) => {
    await imagesReady;
    await route.continue();
  });
  // An item without a cut-out keeps its own art, hidden until it loads.
  await page.goto(origin + "/games/example/shop/review-1", {
    waitUntil: "domcontentloaded",
  });
  const image = page.locator(".shop-pd-art img").first();
  await expect(image).toHaveCSS("opacity", "0");
  await page.screenshot({
    path: info.outputPath("pending-artwork.png"),
    fullPage: true,
  });
  releaseImages();
  await expect(image).toHaveCSS("opacity", "1");
  await page.goto(origin + "/games/example/shop");
  // A search draft applies only on submit, and a filter change keeps it.
  await page.getByLabel("Search shop").fill("Still typing");
  await expect(page).not.toHaveURL(/q=/);
  await page.getByLabel("Region", { exact: true }).focus();
  await expect(page).toHaveURL(/q=Still\+typing/);
  await page.getByLabel("Search shop").fill("");
  await page.getByLabel("Search shop").press("Enter");
  await expect(page).not.toHaveURL(/q=/);
  // Keyboard order: product type, search, region, delivery, sort.
  await page.getByRole("button", { name: "All", exact: true }).focus();
  for (const name of ["Diamonds", "Passes", "Bundles"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name, exact: true })).toBeFocused();
  }
  for (const name of ["Search shop", "Region", "Delivery method", "Sort"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByLabel(name, { exact: true })).toBeFocused();
  }
  // The whole tile is one link, named by the product.
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "55 Diamonds · Global", exact: true }),
  ).toBeFocused();
  await expect(page.locator(".shop-tile").first()).not.toContainText(
    "Instant top-up.",
  );
  await expect(page.locator(".shop-tile").first()).toContainText(
    "View details",
  );
});

test("account filters apply without a button, guard the price and can be cleared", async ({
  page,
}, info) => {
  await page.goto(origin + "/accounts?max_minor=5000&sort=price_asc");
  const search = page.getByLabel("Search accounts");
  const price = page.getByLabel("Maximum price", { exact: true });
  await expect(price).toHaveValue("50.00");
  await price.fill("1.123");
  await price.press("Enter");
  await expect(price).toBeFocused();
  await expect(
    page.getByText("Enter a positive price with at most two decimal places."),
  ).toBeVisible();
  await expect(page).toHaveURL(/max_minor=5000/);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`accounts-filters-${String(width)}.png`),
      fullPage: true,
    });
  }
  await price.fill("40");
  await price.press("Enter");
  await expect(page).toHaveURL(/max_minor=4000/);
  await expect(page).toHaveURL(/sort=price_asc/);
  // A search draft applies when its field is left, never while typing.
  await search.fill("no such account");
  await expect(page).not.toHaveURL(/search=/);
  await page.getByLabel("Sort", { exact: true }).focus();
  await expect(page).toHaveURL(/search=no\+such\+account/);
  await page.getByLabel("Sort", { exact: true }).selectOption("newest");
  await expect(page).not.toHaveURL(/sort=price_asc/);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(origin + "/accounts");
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  await expect(price).toHaveValue("");
});

test("news filters and direct boost type links preserve service context", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/news?q=hero&kind=guide");
  const type = page.getByLabel("Reading type", { exact: true });
  await expect(type).toHaveValue("guide");
  await type.selectOption("patch");
  await expect(page).toHaveURL(/q=hero.*kind=patch/);
  await type.selectOption("");
  await expect(page).not.toHaveURL(/kind=/);
  await expect(page).toHaveURL(/q=hero/);
  await expect(page.getByLabel("Search articles", { exact: true })).toHaveValue(
    "hero",
  );
  await page.screenshot({
    path: info.outputPath("news-filters.png"),
    fullPage: true,
  });
  // D8: the old query form answers with a 301 to the boosting path. The
  // production server does that redirect (tests/seo.test.mjs, D8 cases);
  // this client-only fixture opens the boosting path itself, which shows
  // the custom boost first and the packages after it.
  await page.goto(origin + "/games/example/boosting");
  await expect(page).toHaveURL(origin + "/games/example/boosting");
  await expect(
    page.getByRole("heading", { name: "Custom boost", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Packages", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Boosting type" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("boosting-types.png"),
    fullPage: true,
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("long titles, manual delivery and failed artwork remain readable before opening details", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/shop?q=review-cases");
  await expect(
    page.getByRole("heading", {
      name: "50 + 5 Diamonds · Indonesia — first top-up bonus",
      exact: true,
    }),
  ).toBeVisible();
  const manual = page.locator(".shop-tile").filter({
    has: page.getByRole("heading", { name: "Elite Bundle", exact: true }),
  });
  await expect(manual).toContainText("Delivery:");
  await expect(manual.locator(".shop-tile-region")).toContainText("Global");
  await expect(manual.locator(".shop-tile-region")).toContainText("Indonesia");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`long-cards-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page
    .getByRole("link", {
      name: "50 + 5 Diamonds · Indonesia — first top-up bonus",
      exact: true,
    })
    .click();
  await expect(
    page.getByText(
      "Bonus applies to eligible first top-ups only. Review this condition before ordering.",
    ),
  ).toBeVisible();
  // A failed picture says so in its tile and on the product page.
  await page.route("**/catalog-assets/**", (route) => route.abort());
  await page.goto(origin + "/games/example/shop?q=review-cases");
  const pass = page.locator(".shop-tile").filter({
    has: page.getByRole("heading", { name: /^Monthly Diamond Pass/ }),
  });
  await expect(pass.getByText("Artwork unavailable")).toBeVisible();
  await page.goto(origin + "/games/example/shop/review-1");
  await expect(page.getByText("Artwork unavailable").first()).toBeVisible();
  await page.screenshot({
    path: info.outputPath("failed-artwork.png"),
    fullPage: true,
  });
});

// 04 §3: no search box on /games until the API searches every game, since
// filtering one cursor page while claiming a count was misleading. The old
// in-page game search (and its chip/clear focus test) is removed by design.
test("games directory lists games without a partial-page search box", async ({
  page,
}) => {
  await page.goto(origin + "/games");
  await expect(
    page.getByRole("heading", { level: 1, name: "Games" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await expect(page.getByLabel("Search this game list")).toHaveCount(0);
  await expect(page.getByText(/games in this view/)).toHaveCount(0);
});

test("shop filters align and short mobile dialogs keep focused fields above actions", async ({
  page,
}, info) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(origin + "/games/example/shop");
    const boxes = await Promise.all(
      ["Search shop", "Region", "Delivery method", "Sort"].map((name) =>
        page.getByLabel(name, { exact: true }).boundingBox(),
      ),
    );
    if (boxes.some((box) => !box)) throw new Error("Missing filter bounds");
    const bottoms = boxes.map((box) => (box?.y ?? 0) + (box?.height ?? 0));
    // One row on wide screens (bottom-aligned); stacked on phones.
    if (width >= 1440)
      expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThan(2);
    else
      for (let i = 1; i < bottoms.length; i++)
        expect(bottoms[i] ?? 0).toBeGreaterThan(bottoms[i - 1] ?? 0);
  }
  await page.setViewportSize({ width: 320, height: 480 });
  // Accounts (card #562) and news (card #563) filter in the page now; the
  // staff lists still use the dialog.
  await page.goto(origin + "/list-filters");
  await page.getByRole("button", { name: /^Filters/ }).click();
  for (const name of ["Review status", "Sort reviews"]) {
    const field = page.getByLabel(name, { exact: true });
    await field.focus();
    const bounds = await field.boundingBox();
    const footer = await page
      .locator(".list-filter-dialog-actions")
      .boundingBox();
    const header = await page
      .locator(".list-filter-dialog-heading")
      .boundingBox();
    if (!bounds || !footer || !header) throw new Error("Missing modal bounds");
    expect(bounds.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(footer.y + 1);
  }
  await page.screenshot({
    path: info.outputPath("filters-short-modal.png"),
    fullPage: true,
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("uploaded product artwork keeps responsive sources within its reserved frame", async ({
  page,
}) => {
  await page.route("**/api/v1/artwork/**", async (route) => {
    const response = await route.fetch({
      url: origin + "/catalog-assets/game-mlbb-640.jpg",
    });
    await route.fulfill({ response });
  });
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto(origin + "/games/example/shop?q=responsive-cases");
  // The tile's picture stays inside its 4:3 frame.
  const media = await page.locator(".shop-tile-media").first().boundingBox();
  const picture = await page.locator(pictures).first().boundingBox();
  expect(
    media &&
      picture &&
      picture.x >= media.x - 1 &&
      picture.y >= media.y - 1 &&
      picture.x + picture.width <= media.x + media.width + 1 &&
      picture.y + picture.height <= media.y + media.height + 1,
  ).toBe(true);
  await page.goto(origin + "/games/example/shop/product-responsive");
  const image = page.locator(".shop-pd-art img").first();
  await expect(image).toHaveCSS("opacity", "1");
  // The product page's art uses the content renditions: "wide-small" up to
  // 800 px and "wide" above (app/artwork/image.tsx).
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
    .toContain("/wide-small");
  await page.setViewportSize({ width: 1024, height: 850 });
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
    .toMatch(/\/wide$/);
});
