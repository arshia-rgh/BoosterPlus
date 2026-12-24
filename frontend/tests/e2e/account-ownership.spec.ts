import { staffFitProblems, tableFitProblems } from "./table-fit";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { everySectionAxe } from "./section-axe";

// Synthetic self-hosted ACCOUNTS175 fixture; no backend, account data or external request.
const fixture = fileURLToPath(
  new URL("../fixtures/account-ownership", import.meta.url),
);
const sample = readFileSync(`${fixture}/sample.png`);
// Admin artwork previews are image requests, not fetch calls; serve one synthetic image.
const artwork: Plugin = {
  name: "account-ownership-artwork",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      if (
        request.method === "GET" &&
        request.url?.startsWith("/api/v1/admin/artwork/")
      ) {
        response.setHeader("Content-Type", "image/png");
        response.end(sample);
        return;
      }
      next();
    });
  },
};
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    plugins: [artwork],
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/account-ownership-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fixture,
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    // MEDIA211: pre-bundle the lazily imported converter so a mid-run
    // dependency discovery never reloads a fixture page.
    optimizeDeps: { include: ["mediabunny"] },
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
    throw new Error("Missing preview address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const statusFilter = (page: Page) =>
  page.getByRole("combobox", { name: "Status", exact: true });
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const shots = process.env.ACCOUNTS175_SHOTS;
async function capture(page: Page, name: string) {
  if (shots)
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
}

// D7 and round 29: from 1280 the accounts and orders tables fit
// their region and break no header or reference mid-word.
for (const path of ["/admin/accounts", "/admin/orders"])
  for (const width of [1280, 1366, 1440])
    test(`${path} table fits its region at ${String(width)}px`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "desktop", "desktop widths");
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${origin}${path}`);
      await expect(
        page.locator(":is(.data-table, .staff-t) tbody tr").first(),
      ).toBeVisible();
      expect(
        await (path === "/admin/orders" ? tableFitProblems : staffFitProblems)(
          page,
        ),
      ).toEqual([]);
    });

for (const width of [320, 390, 768, 1440]) {
  test(`inventory separates ownership at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/accounts`);
    const group = page.getByRole("group", { name: "Ownership" });
    const choice = (name: string) =>
      group.getByRole("button", { name, exact: true });
    await expect(choice("All (7)")).toHaveAttribute("aria-pressed", "true");
    await expect(choice("PLAYORA-owned (5)")).toBeVisible();
    await expect(choice("Seller consignment (2)")).toBeVisible();
    await expect(page.locator(".sales-queue tbody tr")).toHaveCount(7);
    await expect(
      page.getByText("Seller payout not confirmed yet."),
    ).toBeVisible();
    await expect(page.getByText("Untitled reviewed account")).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    // Whole choices wrap; no label is broken inside one.
    for (const pill of await group.getByRole("button").all()) {
      const height = (await pill.boundingBox())?.height ?? 0;
      expect(height).toBeLessThan(60);
      expect(height).toBeGreaterThanOrEqual(width < 768 ? 44 : 36);
    }
    // The create action is the page header's primary action (04 §14.1),
    // a full-height tap target. J2: below 768 creating is not offered.
    const add = page
      .locator(".page-heading-actions")
      .getByRole("link", { name: "Add a PLAYORA account" });
    if (width < 768) await expect(add).toBeHidden();
    else {
      await expect(add).toBeVisible();
      expect((await add.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    const axe = await new AxeBuilder({ page })
      .include(".sales-queue")
      .analyze();
    expect(axe.violations).toEqual([]);
    await capture(page, `inventory-${info.project.name}-${String(width)}`);
  });
}

/**
 * R-088 / Round 10 (H1): below 768 an admin editor shows its record header
 * and the note card; its sections and fields are not shown.
 */
async function phoneEditorLocked(page: Page) {
  await expect(
    page.getByRole("note").filter({
      hasText: "Editing needs a larger screen.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Account listing", level: 1 }),
  ).toBeVisible();
  await expect(page.locator("[data-editor-region]")).toBeHidden();
}
/**
 * Staff editing needs 768 px or more (R-088); the phone project runs these
 * editing journeys at that narrowest editing width, with its touch input.
 * Phone behaviour is covered by the phone branches above.
 */
async function editingViewport(page: Page) {
  const size = page.viewportSize();
  if (size && size.width < 768)
    await page.setViewportSize({ width: 768, height: size.height });
}
/** The record's facts; they stay readable on a phone. */
const facts = (page: Page) =>
  page.getByRole("region", { name: "Seller agreement and sale progress" });
/** The admin breadcrumb's parent link, which carries the list's filters. */
function backToList(page: Page) {
  return page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Accounts inventory" })
    .filter({ visible: true })
    .first();
}
test("ownership and status filters persist in the URL and through the editor", async ({
  page,
}) => {
  await page.goto(`${origin}/admin/accounts`);
  const group = page.getByRole("group", { name: "Ownership" });
  await group.getByRole("button", { name: /^Seller consignment/ }).click();
  await expect(page).toHaveURL(/\?owner=consignment$/);
  await expect(page.locator(".sales-queue tbody tr")).toHaveCount(2);
  await expect(
    group.getByRole("button", { name: /^Seller consignment/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await statusFilter(page).selectOption("withdrawn");
  await expect(page).toHaveURL(/\?owner=consignment&state=withdrawn$/);
  await expect(page.locator(".sales-queue tbody tr")).toHaveCount(1);
  await expect(group).toContainText("PLAYORA-owned (0)");
  await page.goBack();
  await expect(page).toHaveURL(/\?owner=consignment$/);
  await page.goForward();
  await expect(statusFilter(page)).toHaveValue("withdrawn");
  await page.getByRole("link", { name: "Grandmaster starter account" }).click();
  await expect(facts(page)).toContainText("Listed for a seller");
  // The breadcrumb returns to the list with its filters (04 §14.2).
  await backToList(page).click();
  await expect(page).toHaveURL(/\?owner=consignment&state=withdrawn$/);
  await expect(statusFilter(page)).toHaveValue("withdrawn");
  await page.goto(`${origin}/admin/accounts?owner=mine`);
  await expect(page).toHaveURL(`${origin}/admin/accounts`);
  await statusFilter(page).selectOption("sold");
  await group.getByRole("button", { name: /^Seller consignment/ }).click();
  await expect(
    page.getByText("No seller consignment listings are sold."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show all statuses" }).click();
  await expect(page).toHaveURL(/\?owner=consignment$/);
});

test("empty and failed inventory states", async ({ page }, info) => {
  await page.goto(`${origin}/admin/accounts?stage=empty`);
  await expect(page.getByText("No account listings yet.")).toBeVisible();
  await page
    .getByRole("group", { name: "Ownership" })
    .getByRole("button", { name: /^PLAYORA-owned/ })
    .click();
  await expect(
    page.getByText(
      "No PLAYORA-owned listings yet. Add one, or accept a buy-before-resale seller offer.",
    ),
  ).toBeVisible();
  await capture(page, `empty-${info.project.name}`);
  await page.goto(`${origin}/admin/accounts?stage=error`);
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await capture(page, `error-${info.project.name}`);
});

test("creates one private draft, recovering an uncertain result with the same request", async ({
  page,
}, info) => {
  await editingViewport(page);
  await page.goto(`${origin}/admin/accounts?stage=uncertain&owner=playora`);
  const add = page.getByRole("link", { name: "Add a PLAYORA account" });
  await add.click();
  await expect(
    page.getByRole("dialog", { name: "Add a PLAYORA account" }),
  ).toBeVisible();
  const game = page.getByLabel("Game");
  await expect(game).toBeFocused();
  await expect(
    game.locator("option", { hasText: "Honor of Kings (account sales off)" }),
  ).toHaveCount(1);
  await capture(page, `create-open-${info.project.name}`);
  await page.getByRole("button", { name: "Create private draft" }).click();
  await expect(game).toHaveAttribute("aria-invalid", "true");
  await expect(game).toBeFocused();
  await expect(page.getByText("Choose a game.").first()).toBeVisible();
  await expect(
    page.getByText("Enter a title of 1–120 characters.").first(),
  ).toBeVisible();
  await capture(page, `create-validation-${info.project.name}`);
  await game.selectOption({ label: "Mobile Legends" });
  await page
    .getByLabel("Public account title")
    .fill("Mythic account, 120 heroes");
  await page.getByRole("button", { name: "Create private draft" }).dblclick();
  const warning = page.getByRole("alert").filter({
    hasText: /couldn’t confirm the draft was created/,
  });
  await expect(warning).toBeFocused();
  await expect(page.getByLabel("Public account title")).toHaveValue(
    "Mythic account, 120 heroes",
  );
  await capture(page, `create-uncertain-${info.project.name}`);
  await page.getByRole("button", { name: "Create private draft" }).click();
  await expect(page).toHaveURL(
    /\/admin\/accounts\/[0-9a-f-]{36}\?section=details$/,
  );
  await expect(page.getByText("Created by staff")).toBeVisible();
  expect(await page.evaluate(() => document.body.dataset.creates)).toBe("2");
  // The breadcrumb returns to the list with its filters (04 §14.2).
  await backToList(page).click();
  await expect(page).toHaveURL(/owner=playora/);
  await expect(
    page.getByRole("link", { name: "Mythic account, 120 heroes" }),
  ).toHaveCount(1);
});

test("a typed new listing asks before it is discarded", async ({ page }) => {
  await editingViewport(page);
  await page.goto(`${origin}/admin/accounts`);
  await page.getByRole("link", { name: "Add a PLAYORA account" }).click();
  await page.getByLabel("Public account title").fill("Typed but unsaved");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("alert")).toBeFocused();
  await page.getByRole("button", { name: "Keep new listing" }).click();
  await expect(page.getByLabel("Public account title")).toHaveValue(
    "Typed but unsaved",
  );
  // The dialog covers the page: Escape and Back are the other ways out.
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Discard this new listing?" }),
  ).toBeVisible();
  // Only the question shows: one main button, no form behind it.
  await expect(page.getByLabel("Public account title")).toBeHidden();
  // Escape keeps the listing, like the button, and gives the focus back.
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Public account title")).toBeFocused();
  // Browsers close a window on the second Escape in a row. This one asks,
  // or goes back to the form, however often it is pressed.
  for (const shown of ["Discard", "form", "Discard", "form"]) {
    await page.keyboard.press("Escape");
    // Long enough for a close by the browser to land.
    await page.waitForTimeout(150);
    await expect(
      page.getByRole("heading", { name: "Discard this new listing?" }),
    ).toBeVisible({ visible: shown === "Discard" });
    await expect(page.getByLabel("Public account title")).toBeVisible({
      visible: shown === "form",
    });
  }
  await expect(page.getByLabel("Public account title")).toHaveValue(
    "Typed but unsaved",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Discard new listing" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/accounts$/);
  await expect(
    page.getByRole("link", { name: "Add a PLAYORA account" }),
  ).toBeFocused();
});

for (const width of [390, 1440]) {
  test(`PLAYORA editor has no seller sections at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${origin}/admin/accounts/${id(1)}?section=details`);
    if (width < 768) {
      await phoneEditorLocked(page);
      await expect(facts(page)).toContainText("PLAYORA-owned");
      expect(await noOverflow(page)).toBe(true);
      return;
    }
    const panel = facts(page);
    await expect(panel).toContainText("PLAYORA-owned");
    await expect(panel).toContainText("Created by staff");
    await expect(panel).toContainText("No seller payout.");
    await expect(panel.getByRole("link")).toHaveCount(0);
    await expect(
      page.getByLabel("Account base price (USD)"),
    ).toHaveAccessibleDescription("The buyer pays 5% more.");
    expect(await noOverflow(page)).toBe(true);
    await capture(
      page,
      `editor-staff-details-${info.project.name}-${String(width)}`,
    );
    await page
      .getByRole("link", { name: "Preview & publication" })
      .first()
      .click();
    const readiness = page.getByRole("region", {
      name: "Before publishing",
    });
    await expect(
      readiness.getByRole("link", { name: "Complete listing details" }),
    ).toBeVisible();
    await expect(
      readiness.getByRole("link", {
        name: "Check the listing price and commissions",
      }),
    ).toBeVisible();
    await expect(
      page.getByLabel(/I confirm PLAYORA owns this account/),
    ).toBeVisible();
    await capture(
      page,
      `editor-staff-publication-${info.project.name}-${String(width)}`,
    );
  });
}

// Staff picture uploads use XMLHttpRequest for byte progress; answer them here.
async function artworkUploads(page: Page) {
  await page.route("**/api/v1/admin/artwork/*/bytes*", async (route) => {
    const artwork =
      new URL(route.request().url()).pathname.split("/").at(5) ?? id(650);
    await route.fulfill({
      json: {
        id: artwork,
        asset: `/api/v1/artwork/${artwork}/wide`,
        purpose: "account",
        width: 1600,
        height: 900,
        focus_x: 50,
        focus_y: 50,
        variants: {},
      },
    });
  });
}

test("every PLAYORA listing section keeps heading order (round 31)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}/admin/accounts/${id(1)}?section=details`);
  await everySectionAxe(page);
});
test("staff builds listing media from uploads and keeps the earlier gallery remove-only", async ({
  page,
}, info) => {
  await editingViewport(page);
  await artworkUploads(page);
  await page.goto(`${origin}/admin/accounts/${id(1)}?section=images`);
  await expect(page.getByText("Shown on account cards.")).toBeVisible();
  await expect(page.getByText("Existing artwork path")).toHaveCount(0);
  await page
    .getByLabel("Card picture: Add picture")
    .setInputFiles(`${fixture}/sample.png`);
  await expect(
    page.getByRole("article", { name: "Card picture" }).getByText("Ready ✓"),
  ).toBeVisible();
  for (const n of [1, 2]) {
    await page
      .locator(".listing-media-upload input")
      .setInputFiles(`${fixture}/sample.png`);
    await expect(
      page
        .getByRole("article", { name: `Picture ${String(n)}` })
        .getByText("Ready ✓"),
    ).toBeVisible();
  }
  await expect(page.getByText("You have unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Move picture 2 earlier" }).click();
  await expect(
    page.getByRole("button", { name: "Move picture 1 later" }),
  ).toBeFocused();
  await capture(page, `editor-images-${info.project.name}`);
  await page.goto(
    `${origin}/admin/accounts/${id(1)}?section=images&stage=full`,
  );
  const earlier = page.getByRole("region", { name: "Earlier pictures (8)" });
  await expect(earlier.getByText("Keep up to 4 pictures.")).toBeVisible();
  await expect(
    earlier.getByRole("button", { name: /^Remove earlier picture/ }),
  ).toHaveCount(8);
  await expect(earlier.getByRole("button", { name: /Move/ })).toHaveCount(0);
  await earlier
    .getByRole("button", { name: "Remove earlier picture 1" })
    .click();
  await expect(
    page.getByRole("region", { name: "Earlier pictures (7)" }),
  ).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await capture(page, `editor-images-full-${info.project.name}`);
});

test("publishes a ready PLAYORA listing and explains closed account sales", async ({
  page,
}, info) => {
  await editingViewport(page);
  await page.goto(
    `${origin}/admin/accounts/${id(1)}?section=publication&stage=ready`,
  );
  await page.getByLabel(/I confirm PLAYORA owns this account/).check();
  await page.getByRole("button", { name: "Preview saved listing" }).click();
  await page.getByRole("button", { name: "Publish account listing" }).click();
  await expect(page.locator(".listing-result")).toBeFocused();
  await expect(page.locator(".listing-result")).toContainText(
    "Published. Buyers can now find this account on the Mobile Legends Accounts page.",
  );
  await expect(page.getByText(/This account is live/)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Pause public listing" }),
  ).toBeVisible();
  await capture(page, `editor-published-${info.project.name}`);
  await page.goto(
    `${origin}/admin/accounts/${id(1)}?section=publication&stage=unavailable`,
  );
  await expect(
    page.getByRole("link", { name: "Enable account sales for this game" }),
  ).toBeVisible();
  // Closed account sales block publication before any request is sent.
  let sent = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/publish")) sent += 1;
  });
  await page.getByLabel(/I confirm PLAYORA owns this account/).check();
  await page.getByRole("button", { name: "Preview saved listing" }).click();
  await page.getByRole("button", { name: "Publish account listing" }).click();
  await expect(page.getByText("Finish the items marked To do.")).toBeVisible();
  expect(sent).toBe(0);
  await capture(page, `editor-unavailable-${info.project.name}`);
});

for (const [n, origin_, wording] of [
  [6, "Bought from seller", /I confirm PLAYORA owns this account/],
  [
    5,
    "Listed for a seller",
    /I reviewed every public field and selected image/,
  ],
] as const) {
  test(`seller-sourced editor keeps its seller sections: ${origin_}`, async ({
    page,
  }, info) => {
    await editingViewport(page);
    await page.goto(`${origin}/admin/accounts/${id(n)}?section=details`);
    const panel = facts(page);
    await expect(panel).toContainText(origin_);
    await expect(panel.locator('a[href*="/admin/submissions/"]')).toBeVisible();
    if (n === 6)
      await expect(panel).toContainText(
        "The seller payout is not confirmed yet",
      );
    else
      await expect(
        page.getByLabel("Account base price (USD)"),
      ).toHaveAccessibleDescription(/must match the accepted seller agreement/);
    await page
      .getByRole("link", { name: "Preview & publication" })
      .first()
      .click();
    await expect(page.getByLabel(wording)).toBeVisible();
    await capture(
      page,
      `editor-${n === 6 ? "buy-first" : "consignment"}-${info.project.name}`,
    );
  });
}

test("the add dialog opens while games load, then focuses the game list", async ({
  page,
}, info) => {
  await editingViewport(page);
  await page.goto(`${origin}/admin/accounts?stage=slow`);
  await page
    .getByRole("link", { name: "Add a PLAYORA account" })
    .click({ timeout: 10000 });
  await expect(
    page.getByRole("dialog", { name: "Add a PLAYORA account" }),
  ).toBeVisible();
  await capture(page, `create-slow-${info.project.name}`);
  await expect(page.getByLabel("Game")).toBeFocused({
    timeout: 5000,
  });
});

for (const width of [320, 390, 768, 1440]) {
  test(`toolbar lays out cleanly at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/accounts`);
    const refresh = page.getByRole("button", { name: "Refresh inventory" });
    await expect(refresh).toHaveAttribute("data-variant", "secondary");
    const status = await statusFilter(page).boundingBox();
    const button = await refresh.boundingBox();
    if (width >= 768)
      // Refresh stays beside Status rather than wrapping onto its own row.
      expect(
        Math.abs(
          (button?.y ?? 0) +
            (button?.height ?? 0) -
            ((status?.y ?? 0) + (status?.height ?? 0)),
        ),
      ).toBeLessThan(12);
    // The board's link to the other side of account sales.
    await expect(
      page
        .locator(".sales-queue")
        .getByRole("link", { name: "Review seller submissions" }),
    ).toHaveAttribute("href", "/admin/submissions");
    await capture(page, `toolbar-${info.project.name}-${String(width)}`);
  });
}

test("record line, card summary and uploader use listing-specific wording", async ({
  page,
}, info) => {
  await editingViewport(page);
  await page.goto(`${origin}/admin/accounts/${id(5)}?section=details`);
  await expect(facts(page).locator(".list-pill")).toHaveText("Paused");
  await expect(
    page.getByText("Customers see these facts before opening the listing.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.goto(`${origin}/admin/accounts/${id(1)}?section=details`);
  await expect(page.getByText(/uses its earlier price/)).toHaveCount(0);
  await expect(
    page.getByText("Customers see these facts before opening the listing."),
  ).toBeVisible();
  await capture(page, `editor-staff-new-draft-${info.project.name}`);
  await artworkUploads(page);
  await page.goto(`${origin}/admin/accounts/${id(1)}?section=images`);
  await expect(
    page.getByText("Uploads stay private until the listing is published."),
  ).toBeVisible();
  const thumbnail = page.getByLabel("Card picture: Add picture");
  await expect(thumbnail).toHaveAccessibleDescription(
    /Shown on account cards\./,
  );
  await thumbnail.setInputFiles(`${fixture}/sample.png`);
  await expect(page.getByLabel("Replace Card picture")).toBeEnabled();
  await expect(
    page.getByText("You have unsaved changes. Save them before publication."),
  ).toBeVisible();
  await capture(page, `editor-images-added-${info.project.name}`);
});

/* MEDIA202 round 2 (B3): a PLAYORA-owned listing's media inside the real
   inventory editor shell, its card preview and the readiness blocker. */
function media202Path(name: string, width: number) {
  const file = `${name}-${String(width)}.png`;
  const directory = process.env.MEDIA202_CAPTURE_DIR;
  return directory ? `${directory}/${file}` : test.info().outputPath(file);
}
for (const width of [390, 1280] as const)
  test(`PLAYORA listing media, card preview and readiness at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${origin}/admin/accounts/${id(1)}?section=images&stage=media`,
    );
    if (width < 768) {
      await phoneEditorLocked(page);
      await expect(
        page.getByRole("heading", { name: "Pictures", exact: true }),
      ).toBeHidden();
      expect(await noOverflow(page)).toBe(true);
      return;
    }
    await expect(
      page.getByRole("heading", { name: "Pictures", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Seller originals/)).toHaveCount(0);
    await expect(
      page.locator("ol.listing-media-pictures > li[data-picture-id]"),
    ).toHaveCount(4);
    await expect(page.getByLabel("Replace Card picture")).toBeAttached();
    expect(await noOverflow(page)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: media202Path("admin-listing-media-playora", width),
      fullPage: true,
    });

    await page.goto(
      `${origin}/admin/accounts/${id(1)}?section=publication&stage=media`,
    );
    await page.getByRole("button", { name: "Preview saved listing" }).click();
    const preview = page.getByRole("region", {
      name: "Private staff listing preview",
    });
    await expect(preview.locator(".account-video-chip")).toHaveText("Video");
    await preview.scrollIntoViewIfNeeded();
    await preview.screenshot({
      path: media202Path("admin-listing-card-preview-playora", width),
    });

    await page.goto(
      `${origin}/admin/accounts/${id(1)}?section=publication&stage=media_blocked`,
    );
    await expect(
      page.getByRole("link", {
        name: "Add a card picture and listing media",
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Publish account listing" }).click();
    await expect(
      page.getByText("Finish the items marked To do."),
    ).toBeVisible();
    await page.screenshot({
      path: media202Path("admin-listing-readiness-blocked-playora", width),
      fullPage: true,
    });

    // MEDIA211 (warn only): a video too heavy to stream keeps publication
    // open and warns inside the Video card with the rate and an export target.
    await page.goto(
      `${origin}/admin/accounts/${id(1)}?section=images&stage=media_heavy`,
    );
    const card = page.getByRole("article", { name: "Video", exact: true });
    await expect(card.locator(".media-slot-warning")).toHaveText(
      "At about 27 Mbit/s, this video needs a faster connection than many customers have. Export it at 720p and about 2 Mbit/s, then upload it again.",
    );
    await expect(card.getByLabel("Replace Video")).toHaveAccessibleDescription(
      /needs a faster connection than many customers have/,
    );
    expect(await noOverflow(page)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: media202Path("media211-listing-heavy-video-card", width),
      fullPage: true,
    });
  });

test("staff can save eleven skin names pasted on separate lines", async ({
  page,
}) => {
  await editingViewport(page);
  await page.goto(
    `${origin}/admin/accounts/${id(1)}?section=details&stage=skin_groups`,
  );
  await page.getByRole("button", { name: /^Public skin collection/ }).click();
  await page.getByRole("button", { name: "Add skin group" }).click();
  await page.getByLabel("Skin category 21").fill("Collector");
  const quantity = page.getByLabel("Quantity in group 21");
  const names = page.getByLabel("Skin or hero names in group 21");
  const save = page.getByRole("button", { name: "Save account listing" });
  await quantity.fill("11");
  const skins = Array.from({ length: 11 }, (_, i) => `Skin ${String(i + 1)}`);
  await names.fill(skins.slice(0, 10).join("\n"));
  await save.click();
  await expect(quantity).toBeFocused();
  await expect(quantity).toHaveAccessibleDescription(
    /Quantity is 11, but this group has 10 named entries/,
  );
  await names.fill([...skins.slice(0, 10), skins[0]].join("\n"));
  await save.click();
  await expect(names).toBeFocused();
  await expect(names).toHaveAccessibleDescription(/Entry 11 repeats “Skin 1”/);
  const pasted = `  ${skins.join("\n \n")}  \n`;
  await names.fill(pasted);
  for (const digits of ["11", "١١", "۱۱"]) {
    await quantity.fill(digits);
    await expect(
      page.getByRole("button", {
        name: "Public skin collection · 31 named",
      }),
    ).toBeVisible();
  }

  await expect(names).toHaveValue(pasted);

  await save.click();
  // The fixture returns the submitted draft. The editor must reload eleven
  // names in order, even though the textarea contained extra whitespace.
  await expect(names).toHaveValue(skins.join("\n"));
  await expect(quantity).toHaveValue("11");
  await expect(
    page.getByLabel("Skin or hero names in group 20", { exact: true }),
  ).toHaveValue("Original skin 20");
  await expect(save).toBeDisabled();
});

for (const width of [320, 390, 820, 1440])
  test(`staff fill Total skins from the seller or by hand at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${origin}/admin/accounts/${id(2)}?section=details&stage=seller_total`,
    );
    if (width < 768) {
      await phoneEditorLocked(page);
      await expect(
        page.getByRole("button", { name: "Use seller’s summary for review" }),
      ).toBeHidden();
      expect(await noOverflow(page)).toBe(true);
      return;
    }
    const heroes = page.getByLabel(/^Hero count/);
    const total = page.getByLabel(/^Total skins/);
    const follows = await heroes.evaluate(
      (hero, input) =>
        hero.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING,
      await total.elementHandle(),
    );
    expect(follows).toBeTruthy();
    await expect(total).toHaveValue("");
    await capture(page, `skin-total-empty-${String(width)}`);
    await page
      .getByRole("button", { name: "Use seller’s summary for review" })
      .click();
    await expect(total).toHaveValue("412");
    await expect(
      page.getByRole("button", {
        name: "Public skin collection · 2 of 412 named",
      }),
    ).toBeVisible();
    await capture(page, `skin-total-seller-${String(width)}`);
    await total.fill("500");
    await expect(
      page.getByRole("button", {
        name: "Public skin collection · 2 of 500 named",
      }),
    ).toBeVisible();
    await total.fill("1");
    const message = "Total can’t be lower than the 2 skins named below.";
    await expect(total).toHaveAccessibleDescription(new RegExp(message));
    await capture(page, `skin-total-lower-${String(width)}`);
    await page.getByRole("button", { name: "Save account listing" }).click();
    await expect(total).toBeFocused();
    await expect(total).toBeInViewport();
    expect(await noOverflow(page)).toBe(true);
    // Fixing the groups instead of the total clears the saved error.
    await page.getByRole("button", { name: /^Public skin collection/ }).click();
    await page.getByLabel("Quantity in group 1").fill("1");
    await page.getByLabel("Skin or hero names in group 1").fill("Aldous");
    await expect(page.getByText(message)).toHaveCount(0);
    await expect(total).not.toHaveAttribute("aria-invalid", "true");
    await page
      .getByRole("button", { name: "Mark skin details as not known" })
      .click();
    await expect(total).toHaveValue("1");
    await capture(page, `skin-total-unknown-kept-${String(width)}`);
    await page
      .getByRole("button", { name: "Confirm this account has no skins" })
      .click();
    await expect(total).toHaveValue("0");
    await expect(
      page.getByRole("button", { name: "Public skin collection · no skins" }),
    ).toBeVisible();
    await expect(page.getByText(message)).toHaveCount(0);
    await capture(page, `skin-total-none-${String(width)}`);
    await page
      .getByRole("button", { name: "Mark skin details as not known" })
      .click();
    await expect(total).toHaveValue("");
    await capture(page, `skin-total-unknown-cleared-${String(width)}`);
    expect(await noOverflow(page)).toBe(true);
    const axe = await new AxeBuilder({ page })
      .include('[data-editor-section="details"]')
      .analyze();
    expect(axe.violations).toEqual([]);
  });

for (const stage of ["seller_total_blank", "seller_total_old"])
  test(`a seller summary with no total keeps staff's value on ${stage}`, async ({
    page,
  }) => {
    // R-088: editing needs 768 or more (the phone case is covered above).
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(
      `${origin}/admin/accounts/${id(2)}?section=details&stage=${stage}`,
    );
    const total = page.getByLabel(/^Total skins/);
    await total.fill("90");
    await page
      .getByRole("button", { name: "Use seller’s summary for review" })
      .click();
    await expect(page.getByLabel(/^Hero count/)).toHaveValue("125");
    await expect(total).toHaveValue("90");
    await expect(
      page.getByRole("button", {
        name: "Public skin collection · 2 of 90 named",
      }),
    ).toBeVisible();
    await capture(page, `skin-total-${stage}`);
  });
