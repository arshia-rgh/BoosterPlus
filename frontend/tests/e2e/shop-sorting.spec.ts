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
// P-2: a tile's only images are its region flags (the top-left marker).
const pictures = ".shop-card img:not(.shop-region-badge img)";
test("streamed products keep controls visible and avoid a second hydration request", async ({
  page,
}, info) => {
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(origin + "/games/example/shop?stream=1&q=loading", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("textbox", { name: "Search shop" }),
    ).toBeVisible();
    await expect(page.getByText("Loading available products…")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Filters/ })).toBeVisible();
    await expect(page.locator(".shop-card")).toHaveCount(3);
    await expect(page.locator("body")).toHaveAttribute("data-shop-reads", "1");
    // P-2: shop tiles are typographic plates, never pictures, so the first
    // card paints its amount with no image request.
    await expect(
      page.locator(".shop-card").first().locator(".tile-plate-numeral"),
    ).toHaveText("55");
    await expect(page.locator(pictures)).toHaveCount(0);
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
  await expect(page.locator(".shop-card h3").first()).toHaveText(
    "50 Diamonds · Indonesia",
  );
  await page.goBack();
  await expect(page.locator(".shop-card h3").first()).toHaveText(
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
  await expect(page.getByRole("button", { name: /^Filters/ })).toBeVisible();
  await expect(page.locator(".shop-card h3").first()).toHaveText(
    "55 Diamonds · Global",
  );
  // P-2 (DESIGN §6.7): every shop tile shows its amount on a plate, with
  // or without item art, and never repeats a picture.
  const sharedArt = page
    .locator(".shop-card")
    .filter({ hasText: "275 Diamonds · Global" });
  await expect(sharedArt.locator(".tile-plate-numeral")).toHaveText("275");
  await expect(sharedArt.locator(".tile-plate-unit")).toHaveText("Diamonds");
  await expect(sharedArt.locator("img")).toHaveCount(0);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByRole("button", { name: /^Filters/ })).toBeVisible();
    // The region marker sits top left on the plate (P-2).
    const badge = page.locator(".shop-card .shop-region-badge").first();
    await expect(badge.locator('svg[data-region="global"]')).toBeVisible();
    const artBox = await page
      .locator(".shop-card .tile-plate")
      .first()
      .boundingBox();
    const badgeBox = await badge.boundingBox();
    expect(
      artBox &&
        badgeBox &&
        badgeBox.x >= artBox.x &&
        badgeBox.x - artBox.x <= 16 &&
        badgeBox.y - artBox.y <= 16,
    ).toBe(true);
    const price = page
      .locator(".shop-card .shop-published-price strong")
      .first();
    await expect(price).toBeVisible();
    await expect(price).not.toContainText("From");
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
      path: info.outputPath(`browse-${String(width)}.png`),
      fullPage: true,
    });
  }
  for (const [sort, first] of [
    ["diamonds_desc", "275 Diamonds · Global"],
    ["price_asc", "5 Diamonds · Indonesia"],
    ["price_desc", "Elite Bundle · Indonesia"],
    ["diamonds_asc", "55 Diamonds · Global"],
  ]) {
    await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByLabel("Sort by", { exact: true }).selectOption(sort ?? "");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page.locator(".shop-card h3").first()).toHaveText(first ?? "");
  }
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Region", { exact: true }).selectOption("Indonesia");
  await page
    .getByLabel("Sort by", { exact: true })
    .selectOption("diamonds_desc");
  await page.getByRole("button", { name: "Apply filters" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".shop-card h3").first()).toHaveText(
    "50 Diamonds · Indonesia",
  );
  await page
    .getByRole("link", {
      name: "View details for 50 Diamonds · Indonesia",
      exact: true,
    })
    .click();
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Shop", exact: true })
    .click();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByLabel("Region", { exact: true })).toHaveValue(
    "Indonesia",
  );
  await expect(page.getByLabel("Sort by", { exact: true })).toHaveValue(
    "diamonds_desc",
  );
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Clear all" }).click();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByLabel("Sort by", { exact: true })).toHaveValue(
    "diamonds_asc",
  );
});
test("pagination preserves sorting and changing it resets the page", async ({
  page,
}) => {
  await page.goto(origin + "/games/example/shop?sort=price_asc");
  await page.getByRole("link", { name: "Next products" }).click();
  await expect(page).toHaveURL(/sort=price_asc.*after=fixture-next/);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page
    .getByLabel("Sort by", { exact: true })
    .selectOption("diamonds_desc");
  await page.getByRole("button", { name: "Apply filters" }).click();
  expect(new URL(page.url()).searchParams.has("after")).toBe(false);
  await expect(page.locator(".shop-card h3").first()).toHaveText(
    "275 Diamonds · Global",
  );
  await page.goBack();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByLabel("Sort by", { exact: true })).toHaveValue(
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
  await page.goto(origin + "/games/example/shop?q=error&sort=price_desc");
  await expect(page.getByRole("button", { name: "Retry shop" })).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Remove sort by filter: Price: high to low",
    }),
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath("error.png"), fullPage: true });
  await page.goto(origin + "/games/example/shop?q=loading&sort=price_desc");
  await expect(page.getByText("Loading available products…")).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Remove sort by filter: Price: high to low",
    }),
  ).toBeVisible();
  await expect(page.locator(".shop-card")).toHaveCount(3);
});

test("modal drafts, keyboard focus, chips and image loading stay clear", async ({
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
  // P-2: tiles carry no pictures; item art loads on the product page, in
  // its aperture, hidden until it has loaded.
  await page.goto(origin + "/games/example/shop/product-0", {
    waitUntil: "domcontentloaded",
  });
  const image = page.locator(".shop-detail-art img").first();
  await expect(image).toHaveCSS("opacity", "0");
  await expect(image).toHaveAttribute("alt", "Mobile Legends artwork");
  await page.screenshot({
    path: info.outputPath("pending-artwork.png"),
    fullPage: true,
  });
  releaseImages();
  await expect(image).toHaveCSS("opacity", "1");
  await page.goto(origin + "/games/example/shop");
  const trigger = page.getByRole("button", { name: /^Filters/ });
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Shop filters" });
    // DESIGN §6.4: a form dialog opens on its first field.
    await expect(dialog.locator("select, input").first()).toBeFocused();
    await page.getByLabel("Region", { exact: true }).selectOption("Indonesia");
    expect(new URL(page.url()).searchParams.has("region")).toBe(false);
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`modal-${String(width)}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(page.getByLabel("Region", { exact: true })).toHaveValue("");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
  }
  await trigger.click();
  await page.getByLabel("Region", { exact: true }).selectOption("Indonesia");
  await page.getByRole("button", { name: "Apply filters" }).click();
  const chip = page.getByRole("button", {
    name: "Remove region filter: Indonesia",
  });
  await expect(chip).toBeVisible();
  await page.getByLabel("Search shop").fill("Still typing");
  await trigger.click();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(trigger).toBeFocused();
  await expect(page.getByLabel("Search shop")).toHaveValue("Still typing");
  await expect(page.locator(".shop-card").first()).not.toContainText(
    "Instant top-up.",
  );
  await expect(
    page.getByRole("link", { name: "View details for 55 Diamonds · Global" }),
  ).toHaveText("View details →");
});

test("account filters retain currency guards and clear dependent chips", async ({
  page,
}, info) => {
  await page.goto(
    origin + "/accounts?currency=USD&max_minor=5000&sort=price_asc",
  );
  await expect(page.getByLabel("Search accounts")).toBeVisible();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByLabel("Maximum price", { exact: true }).fill("1.123");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByLabel("Maximum price", { exact: true })).toBeFocused();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Maximum price", { exact: true }).fill("50.00");
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`accounts-modal-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "Cancel" }).click();
  await page
    .getByRole("button", { name: "Remove listing currency filter: USD" })
    .click();
  await expect(page).not.toHaveURL(/currency=|max_minor=/);
  await expect(page).toHaveURL(/sort=newest/);
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page
    .getByLabel("Sort accounts", { exact: true })
    .selectOption("price_asc");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.getByLabel("Listing currency", { exact: true }),
  ).toBeFocused();
  await expect(
    page.getByText("Enter a listing currency to compare prices."),
  ).toBeVisible();
});

test("news filters and direct boost type links preserve service context", async ({
  page,
}, info) => {
  await page.goto(origin + "/games/example/news?q=hero&kind=guide");
  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByLabel("Reading type", { exact: true })).toHaveValue(
    "guide",
  );
  await page.getByLabel("Reading type", { exact: true }).selectOption("patch");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/q=hero.*kind=patch/);
  await page
    .getByRole("button", { name: "Remove reading type filter: Patch notes" })
    .click();
  await expect(page.getByLabel("Search news and guides")).toHaveValue("hero");
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.screenshot({
    path: info.outputPath("news-modal.png"),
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
  const manual = page.locator(".shop-card").filter({
    has: page.getByRole("heading", { name: "Elite Bundle", exact: true }),
  });
  await expect(manual).toContainText("2–24 hours");
  await expect(manual.locator(".shop-card-meta")).toContainText("Global");
  await expect(manual.locator(".shop-card-meta")).toContainText("Indonesia");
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
      name: "View details for 50 + 5 Diamonds · Indonesia — first top-up bonus",
      exact: true,
    })
    .click();
  await expect(
    page.getByText(
      "Bonus applies to eligible first top-ups only. Review this condition before ordering.",
    ),
  ).toBeVisible();
  // Tiles are plates (P-2), so a failed picture shows on the product page.
  await page.route("**/catalog-assets/**", (route) => route.abort());
  await page.goto(origin + "/games/example/shop?q=review-cases");
  await expect(page.locator(pictures)).toHaveCount(0);
  await page
    .getByRole("link", {
      name: "View details for 50 + 5 Diamonds · Indonesia — first top-up bonus",
      exact: true,
    })
    .click();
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

test("search actions align and short mobile dialogs keep focused fields above actions", async ({
  page,
}, info) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(origin + "/games/example/shop");
    const input = await page.getByLabel("Search shop").boundingBox();
    const search = await page
      .getByRole("button", { name: "Search", exact: true })
      .boundingBox();
    const filters = await page
      .getByRole("button", { name: /^Filters/ })
      .boundingBox();
    if (!input || !search || !filters)
      throw new Error("Missing toolbar bounds");
    expect(
      Math.abs(search.y + search.height - filters.y - filters.height),
    ).toBeLessThan(2);
    if (width > 600)
      expect(
        Math.abs(input.y + input.height - search.y - search.height),
      ).toBeLessThan(2);
    else expect(search.y).toBeGreaterThan(input.y + input.height);
  }
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto(
    origin + "/accounts?currency=USD&max_minor=5000&sort=price_asc",
  );
  await page.getByRole("button", { name: /^Filters/ }).click();
  for (const name of ["Maximum price", "Sort accounts"]) {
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
    path: info.outputPath("accounts-short-modal.png"),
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
  // P-2: tiles carry no pictures; the uploaded art shows on the product
  // page, whose aperture uses the card renditions.
  await page.goto(origin + "/games/example/shop?q=responsive-cases");
  await expect(page.locator(pictures)).toHaveCount(0);
  await page.goto(origin + "/games/example/shop/product-responsive");
  const image = page.locator(".shop-detail-art img").first();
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
