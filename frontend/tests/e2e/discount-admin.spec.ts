import { tableFitProblems } from "./table-fit";
import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// Synthetic self-hosted DISCOUNT178 staff fixture; no backend, funds or external request.
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/discount-admin-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/discount-admin", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    appType: "spa",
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

const shots = fileURLToPath(
  new URL("../../../.cache/discounts", import.meta.url),
);
async function shot(page: Page, name: string, width: number) {
  mkdirSync(shots, { recursive: true });
  await page.screenshot({
    path: `${shots}/admin-${name}-${String(width)}.png`,
    fullPage: true,
  });
}
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
async function accessible(page: Page) {
  const results = await new AxeBuilder({ page }).include("main").analyze();
  expect(results.violations).toEqual([]);
}
/**
 * Every visible control inside main meets the 44px target. Dense admin
 * table controls may be 36 px tall when an absolutely positioned pseudo
 * element extends their hit area to 44 px (DESIGN §4.5 `--control-h-sm`).
 */
async function targets(page: Page) {
  const small = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        "main button, main a.ui-button, main .discount-tabs a, main .discount-open a, main .discount-row a, main .discount-segmented label, main .discount-cards label",
      ),
    ]
      .filter((node) => node.offsetParent !== null)
      .map((node) => {
        const height = node.getBoundingClientRect().height;
        const hit = (["::before", "::after"] as const).map((pseudo) => {
          const style = getComputedStyle(node, pseudo);
          if (style.content === "none" || style.position !== "absolute")
            return 0;
          const top = parseFloat(style.top),
            bottom = parseFloat(style.bottom);
          return Number.isNaN(top) || Number.isNaN(bottom)
            ? 0
            : height - top - bottom;
        });
        return {
          text: node.textContent.trim(),
          height: Math.max(height, ...hit),
        };
      })
      .filter((node) => node.height < 43.5),
  );
  expect(small).toEqual([]);
}

/**
 * Admin editors are read-only below 768 (DESIGN §7.4, 04 §14.1 C). R-088 and
 * Round 10 (H1): the page says so in a note card, and the editor's form
 * region and record content are not shown at all, so nothing can change.
 */
async function readOnlyEditor(page: Page) {
  await expect(
    page.getByRole("note").filter({
      hasText: "Editing needs a larger screen.",
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Name")).toBeHidden();
  await expect(page.getByLabel("Discount", { exact: true })).toBeHidden();
  for (const name of ["Start discount", "Save changes"])
    await expect(page.getByRole("button", { name })).toBeHidden();
  expect(await noOverflow(page)).toBe(true);
  await accessible(page);
}

/** J2: below 768 a decision form is not shown; its note card is. */
async function decisionsHidden(page: Page) {
  await expect(
    page.getByRole("note").filter({
      hasText: "Editing needs a larger screen.",
    }),
  ).toBeVisible();
  for (const name of ["Approve discount", "Reject"])
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
}

for (const width of [1440, 820, 390, 320]) {
  test(`create, preview, start, edit live and end a discount at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts`);
    await expect(page.locator(".discount-rules")).toContainText(
      "Autumn boost sale",
    );
    await expect(
      page.getByRole("link", { name: "Seller requests, 2 waiting" }),
    ).toBeVisible();
    // The staff menu carries no count badges (DESIGN §7.3); the waiting
    // requests are counted on the page's own tab above.
    if (width >= 1024)
      await expect(
        page
          .getByRole("navigation", { name: "Admin navigation", exact: true })
          .getByRole("link", { name: "Discounts", exact: true }),
      ).toHaveAttribute("aria-current", "page");
    expect(await noOverflow(page)).toBe(true);
    await targets(page);
    await accessible(page);
    await shot(page, "list", width);

    if (width < 768) {
      // R-088: no way into a new discount on a phone; a direct link shows
      // the note and no form.
      await expect(
        page.getByRole("link", { name: "New discount" }),
      ).toBeHidden();
      await page.goto(`${origin}/admin/discounts/new`);
      await readOnlyEditor(page);
      await shot(page, "editor-read-only", width);
      return;
    }
    await page.getByRole("link", { name: "New discount" }).first().click();
    await page.getByLabel("Name").fill("Shop week");
    await page.getByLabel("Discount", { exact: true }).fill("60");
    await page.getByRole("button", { name: "Start discount" }).click();
    await expect(
      page
        .getByText("Discounts above 50% need the owner. Enter 50 or less.")
        .first(),
    ).toBeVisible();
    await expect(page.getByLabel("Discount", { exact: true })).toBeFocused();
    await page.getByLabel("Discount", { exact: true }).fill("15");
    await page.getByRole("radio", { name: /A category/ }).check();
    await page.getByRole("radio", { name: "Shop", exact: true }).check();
    const preview = page.getByRole("region", { name: "Price preview" });
    await expect(preview).toContainText("Lower price");
    await expect(preview).toContainText("Limited by supplier cost");
    await expect(preview).toContainText("Better offer: Weekend shop · −25%");
    await expect(preview).toContainText("Also covered by 1 offer");
    await page.getByText(/^Change schedule/).click();
    await expect(
      page.getByText("An end date within 30 days is recommended."),
    ).toBeVisible();
    await page.getByRole("radio", { name: "On a date" }).check();
    await expect(
      page.getByText("An end date within 30 days is recommended."),
    ).toBeVisible();
    await expect(page.getByLabel("End date and time")).not.toHaveAttribute(
      "max",
    );
    await page
      .getByLabel("End date and time")
      .fill(new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 16));
    await page.getByLabel("Show the end date to customers").check();
    await expect(preview).toContainText("USD 1.70");
    expect(await noOverflow(page)).toBe(true);
    await targets(page);
    await accessible(page);
    await shot(page, "editor", width);
    await page.getByRole("button", { name: "Start discount" }).click();
    await expect(page.getByText("Discount started.")).toBeVisible();
    // Round 12 (L4): the record's title is the page's h1.
    await expect(
      page.getByRole("heading", { level: 1, name: "Shop week" }),
    ).toBeVisible();

    await page.getByLabel("Discount", { exact: true }).fill("20");
    await expect(
      page.getByText(
        "New purchases use these prices. Existing orders keep their agreed price.",
      ),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Pause" })).toBeDisabled();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    // Activity is a Disclosure (DESIGN §6.5); the admin menu also has an
    // "Activity" link, so name the button.
    const activity = page.getByRole("button", {
      name: "Activity",
      exact: true,
    });
    await activity.click();
    await expect(activity).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Discount: 15% → 20%")).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(page, "record", width);

    await page.getByRole("button", { name: "End now" }).click();
    const confirm = page.getByRole("dialog", { name: "End Shop week now?" });
    await expect(confirm).toContainText(
      "This discount stops applying to new purchases. Other eligible discounts still apply.",
    );
    await expect(confirm.getByRole("heading")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(confirm).toHaveCount(0);
    await expect(page.getByRole("button", { name: "End now" })).toBeFocused();
    await page.getByRole("button", { name: "End now" }).click();
    await expect(confirm.getByRole("heading")).toBeFocused();
    await confirm.getByRole("button", { name: "End now" }).click();
    await expect(page.getByText("Discount ended.")).toBeVisible();
    await expect(page.locator(".discount-badges")).toContainText("Ended");
    await expect(page.getByRole("button", { name: "Archive" })).toBeVisible();
  });

  test(`approve and reject seller requests at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts?tab=requests`);
    await expect(page.locator(".discount-table")).toContainText(
      "Current USD 210.00 → Proposed USD 189.00",
    );
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(page, "requests", width);
    await page
      .getByRole("link", { name: "Review Mythical Glory · 132 heroes request" })
      .click();
    await expect(page.getByText("Waiting for review")).toBeVisible();
    await expect(
      page.getByRole("complementary", { name: "Buyer preview" }),
    ).toContainText("−10%");
    const change = page.locator("th.seller-change");
    if (width <= 1100) await expect(change).toBeHidden();
    else await expect(change).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await targets(page);
    await accessible(page);
    await shot(page, "review", width);
    if (width < 768) {
      // J2: the request stays readable on a phone; deciding needs 768+.
      await decisionsHidden(page);
      return;
    }
    await page.getByRole("button", { name: "Approve discount" }).click();
    await expect(
      page.getByText("Discount approved. The listing price is updated."),
    ).toBeVisible();

    await page.goto(`${origin}/admin/discounts?tab=requests`);
    await page
      .getByRole("link", { name: "Review Legend V · 64 heroes request" })
      .click();
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(page.getByLabel("Reason for the seller")).toBeFocused();
    await page.getByRole("button", { name: "Reject request" }).click();
    await expect(page.getByText("Add a reason for the seller.")).toBeVisible();
    await page
      .getByLabel("Reason for the seller")
      .fill("The price is already below similar accounts.");
    await page.getByRole("button", { name: "Reject request" }).click();
    await expect(
      page.getByText("Request rejected. The seller sees your reason."),
    ).toBeVisible();
    await expect(page.getByText("Not approved", { exact: true })).toBeVisible();
  });

  test(`product editor discount rows at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discount-rows`);
    await expect(
      page.getByText(
        /Autumn boost sale · Boost services · until .+\. Customers pay USD 38\.25 instead of USD 45\.00\./,
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Shop week (15%) · limited to 6% by supplier cost. Customers pay USD 1.88 instead of USD 2.00.",
      ),
    ).toBeVisible();
    await expect(page.getByText("No discount on this item.")).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await targets(page);
    await accessible(page);
    await shot(page, "rows", width);
    await page.getByRole("link", { name: "Add a discount" }).click();
    if (width < 768) await readOnlyEditor(page);
    else
      await expect(
        page.getByRole("list", { name: "Chosen items" }),
      ).toContainText("Mythical Glory · 132 heroes");
    await expect(
      page.getByRole("link", { name: "← Back to this item" }),
    ).toBeVisible();
  });
}

async function noEffect(page: Page, width: number) {
  await page.goto(
    `${origin}/admin/discounts/00000000-0000-4000-8000-000000000001?case=no-effect`,
  );
  const message = page.getByText(
    "This discount does not lower any price right now.",
  );
  if (width < 768) {
    // Round 10 (H1): below 768 the record's content is not shown, only its
    // header and the note.
    await expect(
      page.getByRole("note").filter({
        hasText: "Editing needs a larger screen.",
      }),
    ).toBeVisible();
    await expect(message).toBeHidden();
  } else {
    await expect(message).toBeVisible();
    await expect(page.getByText("No reduction").first()).toBeVisible();
  }
  await shot(page, "no-effect", width);
}

for (const width of [1440, 820, 390, 320]) {
  test(`manager empty, retry and held replacement states at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts?case=list-error`);
    // DataTable error state (DESIGN §6.6 PanelState): a named heading and an
    // alert that says the filters are kept, with Try again.
    await expect(
      page.getByRole("heading", { name: "Discount rules could not be loaded" }),
    ).toBeVisible();
    await expect(page.getByRole("alert")).toContainText(
      "Your filters are kept.",
    );
    await shot(page, "list-error", width);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    // ListFilters (§6.9): status is a grouped filter.
    await page.getByRole("button", { name: /^Filters/ }).click();
    const discountFilters = page.getByRole("dialog", {
      name: "Filter discounts",
    });
    await discountFilters.getByLabel("Status").selectOption("paused");
    await discountFilters
      .getByRole("button", { name: "Apply filters", exact: true })
      .click();
    await expect(page.getByText("No paused discounts")).toBeVisible();
    await shot(page, "list-empty", width);
    await page.goto(
      `${origin}/admin/discounts/requests/00000000-0000-4000-8000-000000000300?case=held`,
    );
    if (width < 768) await decisionsHidden(page);
    else {
      await expect(
        page.getByRole("button", { name: "Approve discount" }),
      ).toBeDisabled();
      await expect(page.getByText(/its review time is paused/)).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Approve discount" }),
      ).toHaveAccessibleDescription(
        "A buyer has reserved this account. Approval is available when the reservation ends; its review time is paused.",
      );
      await expect(
        page.getByRole("button", { name: "Reject", exact: true }),
      ).toBeEnabled();
    }
    await shot(page, "held", width);
    await page.goto(
      `${origin}/admin/discounts/requests/00000000-0000-4000-8000-000000000300?case=replacement`,
    );
    await expect(
      page.getByRole("columnheader", { name: "Current" }),
    ).toBeAttached();
    await expect(page.getByRole("table")).toContainText("USD 199.50");
    await expect(
      page.getByRole("columnheader", { name: "Change from original" }),
    ).toHaveCount(0);
    const payouts = page
      .getByRole("row", { name: /Payout amount/ })
      .locator(".account-money");
    await expect(payouts).toHaveCount(3);
    expect(
      await payouts.evaluateAll((values) =>
        values.every((value) => {
          const range = document.createRange();
          range.selectNodeContents(value);
          return (
            range.getClientRects().length === 1 &&
            value.getBoundingClientRect().right <= innerWidth
          );
        }),
      ),
    ).toBe(true);
    await page.getByText("Seller consent", { exact: true }).click();
    await accessible(page);
    expect(await noOverflow(page)).toBe(true);
    await shot(page, "replacement", width);
  });

  test(`preview retry, no effect and optional sections at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts/new?case=preview-error`);
    if (width < 768) {
      await readOnlyEditor(page);
      await noEffect(page, width);
      return;
    }
    await page.getByLabel("Name").fill("Everything week");
    await page.getByLabel("Discount", { exact: true }).fill("15");
    await page.getByRole("radio", { name: "Everything" }).check();
    const preview = page.getByRole("region", { name: "Price preview" });
    await expect(
      preview.getByRole("button", { name: "Try again" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Start discount" }),
    ).toBeDisabled();
    await shot(page, "preview-error", width);
    await preview.getByRole("button", { name: "Try again" }).click();
    await expect(
      page.getByRole("button", { name: "Start discount" }),
    ).toBeEnabled();
    await expect(page.getByRole("radio", { name: "Later" })).toBeHidden();
    await page.getByText(/^Exclude items \(optional\)/).click();
    await page.getByLabel(/Search boost packages/i).fill("Weekly");
    await expect(
      page.getByText("Weekly Diamond Pass", { exact: true }).first(),
    ).toBeVisible();
    await accessible(page);
    expect(await noOverflow(page)).toBe(true);
    await shot(page, "everything", width);
    await noEffect(page, width);
  });
}

test("staff replacement review reflows at 200 percent text on tablet", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1000 });
  await page.goto(
    `${origin}/admin/discounts/requests/00000000-0000-4000-8000-000000000300?case=replacement`,
  );
  await expect(page.getByRole("table")).toContainText("USD 199.50");
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await page.getByText("Seller consent", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Approve discount" }),
  ).toBeEnabled();
  expect(await noOverflow(page)).toBe(true);
  await accessible(page);
  await shot(page, "replacement-text200", 820);
});

test("below-floor published prices require review in the staff preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1000 });
  await page.goto(
    `${origin}/admin/discounts/00000000-0000-4000-8000-000000000001?case=below-floor`,
  );
  const preview = page.getByRole("region", { name: "Price preview" });
  const row = preview
    .getByRole("row", { name: /Bought-first account needing price review/ })
    .first();
  await expect(
    row.getByText("Price review required", { exact: true }),
  ).toBeVisible();
  await expect(row.getByText("USD 5.25", { exact: true })).toHaveCount(1);
  await expect(row.getByText("No reduction", { exact: true })).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
  await accessible(page);
  await shot(page, "below-floor", 820);
});

// D7 and round 29: from 1280 the discounts table fits its region, keeps the
// sticky header, and breaks no header ("Reduction") mid-word.
for (const width of [1280, 1366, 1440])
  test(`/admin/discounts table fits its region at ${String(width)}px`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "desktop widths");
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts`);
    await expect(page.locator(".data-table tbody tr").first()).toBeVisible();
    expect(await tableFitProblems(page)).toEqual([]);
  });
