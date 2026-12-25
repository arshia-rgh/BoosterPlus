import { staffFitProblems } from "./table-fit";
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
        "main button, main a.ui-button, main a.btn, main .staff-tabs a, main .discount-row a, main .discount-segmented label, main .discount-cards label",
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

/** #683: every item picker (segmented control, search, chips) wraps inside
 * the Applies to card instead of running past its edge. */
async function pickerInside(page: Page) {
  expect(
    await page
      .locator('fieldset[aria-labelledby="discount-applies-title"]')
      .evaluate((card) => {
        const box = card.getBoundingClientRect();
        return [
          ...card.querySelectorAll(".discount-picker, .discount-picker *"),
        ]
          .filter((node) => {
            const rect = node.getBoundingClientRect();
            return (
              rect.width > 0 &&
              (rect.left < box.left - 1 || rect.right > box.right + 1)
            );
          })
          .map((node) => node.className || node.tagName);
      }),
  ).toEqual([]);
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
  for (const name of ["Approve discount", "Reject request"])
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
}

for (const width of [1440, 820, 390, 320]) {
  test(`create, preview, start, edit live and end a discount at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts`);
    await expect(
      page.getByRole("table", { name: "Discount rules" }),
    ).toContainText("Autumn boost sale");
    // ViewTabs: the count is hidden from assistive tech and the hidden
    // ", 2 waiting" is its own box, so Chromium joins the name with a space.
    await expect(
      page.getByRole("link", { name: /^Seller requests ?, 2 waiting$/ }),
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
    // AdmDiscountNew: the category is a select.
    await page.getByLabel("Category", { exact: true }).selectOption("shop");
    const preview = page.getByRole("region", { name: "Price preview" });
    await expect(preview).toContainText("Lower price");
    // AdmDiscountNew: the Result pills are one word per outcome; the line
    // under the table says, per item, what limited it or which offer is better.
    await expect(preview).toContainText("Limited reduction");
    await expect(preview).toContainText(
      // Staff-typed names are bidi-isolated (card #574).
      "\u2068Starlight Membership\u2069: limited by supplier cost.",
    );
    await expect(preview).toContainText("Better discount");
    await expect(preview).toContainText(
      "\u2068Twilight Pass bundle\u2069: better offer \u2068Weekend shop\u2069 · −25%.",
    );
    await expect(preview).toContainText("Also covered by 1 offer");
    // AdmDiscountNew: the schedule fields are always shown (no disclosure).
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
      page.getByRole("heading", {
        level: 1,
        name: "Discount \u2068Shop week\u2069",
      }),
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
    // AdmDiscountRecord: Activity is a card under the price preview; the
    // admin menu also has an "Activity" link, so name the region.
    const activity = page.getByRole("region", {
      name: "Activity",
      exact: true,
    });
    await expect(activity.getByText("Discount: 15% → 20%")).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(page, "record", width);

    await page.getByRole("button", { name: "End now" }).click();
    const confirm = page.getByRole("dialog", {
      name: "End \u2068Shop week\u2069 now?",
    });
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
    await expect(
      page.getByRole("group", { name: "Discount status actions" }),
    ).toContainText("Ended");
    await expect(page.getByRole("button", { name: "Archive" })).toBeVisible();
  });

  test(`approve and reject seller requests at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/discounts?tab=requests`);
    await expect(
      page.getByRole("table", { name: "Seller discount requests" }),
    ).toContainText("Current USD 210.00 → Proposed USD 189.00");
    expect(await noOverflow(page)).toBe(true);
    await accessible(page);
    await shot(page, "requests", width);
    await page
      .getByRole("link", { name: "Review Mythical Glory · 132 heroes request" })
      .click();
    await expect(page.getByText("Waiting for review")).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Buyer preview" }),
    ).toContainText("−10%");
    // The price-change table is label/value cards below 1440 (canvas
    // `cards-xl`), so its column heads show only from 1440.
    const change = page.getByRole("columnheader", {
      name: "Change from original",
    });
    if (width < 1440) await expect(change).toBeHidden();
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
    // AdmDiscountRequest: the reason field is always shown; rejecting
    // without a reason says so and moves focus to the field.
    await page.getByRole("button", { name: "Reject request" }).click();
    await expect(page.getByText("Add a reason for the seller.")).toBeVisible();
    await expect(page.getByLabel("Reason for the seller")).toBeFocused();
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
      page.getByRole("link", { name: "Back to this item", exact: true }),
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
    // RegionError (design system 2.1, the staff pages' list error): in place
    // of the table, an alert that says the filters are kept, with Try again.
    await expect(page.getByRole("alert")).toContainText(
      "Your filters are kept.",
    );
    await expect(page.getByRole("table")).toHaveCount(0);
    await shot(page, "list-error", width);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    // AdmDiscounts: status is an inline segmented control.
    const paused = page
      .getByRole("group", { name: "Discount status" })
      .getByRole("button", { name: "Paused", exact: true });
    await paused.click();
    await expect(paused).toHaveAttribute("aria-pressed", "true");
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
        page.getByRole("button", { name: "Reject request", exact: true }),
      ).toBeEnabled();
    }
    await shot(page, "held", width);
    await page.goto(
      `${origin}/admin/discounts/requests/00000000-0000-4000-8000-000000000300?case=replacement`,
    );
    // Below 1440 the table is label/value cards (canvas `cards-xl`) and its
    // head is not displayed, so the heads are matched in the DOM.
    await expect(
      page.getByRole("columnheader", { name: "Current", includeHidden: true }),
    ).toBeAttached();
    await expect(page.getByRole("table")).toContainText("USD 199.50");
    await expect(
      page.getByRole("columnheader", {
        name: "Change from original",
        includeHidden: true,
      }),
    ).toHaveCount(0);
    const payouts = page
      .getByRole("row", { name: /Payout amount/ })
      .locator(".staff-money");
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
    await page.getByRole("radio", { name: "Specific items" }).check();
    await pickerInside(page);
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
    // The schedule defaults to starting now, so no start date is asked.
    await expect(page.getByRole("radio", { name: "Now" })).toBeChecked();
    await expect(page.getByLabel("Start date and time")).toBeHidden();
    await page.getByText(/^Exclude items \(optional\)/).click();
    await page.getByLabel(/Search boost packages/i).fill("Weekly");
    await expect(
      page.getByText("Weekly Diamond Pass", { exact: true }).first(),
    ).toBeVisible();
    await accessible(page);
    expect(await noOverflow(page)).toBe(true);
    await pickerInside(page);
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
    await expect(
      page.getByRole("table", { name: "Discount rules" }).locator("tbody tr"),
    ).not.toHaveCount(0);
    expect(await staffFitProblems(page)).toEqual([]);
    expect(
      await page
        .getByRole("table", { name: "Discount rules" })
        .locator("thead th")
        .first()
        .evaluate((head) => getComputedStyle(head).position),
    ).toBe("sticky");
  });

/** #1050 and #765: every segmented control (Applies to, Starts, Ends) stays
 * inside its card, Starts and Ends never cover each other, and the end date
 * shows its whole value, from tablet to desktop and in longer languages. */
async function choicesInside(page: Page) {
  return page.evaluate(async () => {
    // The preview's scroll stop is set one frame after a resize (#1050).
    for (let frame = 0; frame < 2; frame++)
      await new Promise(requestAnimationFrame);
    const problems: string[] = [];
    for (const control of document.querySelectorAll(
      ".discount-editor .discount-segmented",
    )) {
      const card = control.closest(".discount-card");
      if (!card) continue;
      const style = getComputedStyle(card);
      const box = card.getBoundingClientRect();
      const left = box.left + parseFloat(style.paddingLeft) - 1;
      const right = box.right - parseFloat(style.paddingRight) + 1;
      for (const node of [control, ...control.querySelectorAll("label")]) {
        const rect = node.getBoundingClientRect();
        if (rect.width && (rect.left < left || rect.right > right))
          problems.push(`past its card: ${node.textContent}`);
        if (node.scrollWidth > node.clientWidth + 1)
          problems.push(`words past their box: ${node.textContent}`);
      }
    }
    const columns = [
      ...document.querySelectorAll(".discount-schedule .discount-grid > *"),
    ].map((column) => column.getBoundingClientRect());
    columns.forEach((a, i) => {
      columns.slice(i + 1).forEach((b) => {
        if (
          a.left < b.right &&
          b.left < a.right &&
          a.top < b.bottom &&
          b.top < a.bottom
        )
          problems.push("Starts and Ends overlap");
      });
    });
    // The price preview table fits its card, except Russian at 1440, where
    // it may scroll inside the card as a labelled keyboard stop (#1050).
    for (const wrap of document.querySelectorAll(
      ".discount-preview .staff-table-wrap",
    )) {
      const scrolls = wrap.scrollWidth > wrap.clientWidth + 1;
      if (scrolls && document.documentElement.lang !== "ru")
        problems.push(
          `preview table scrolls: ${String(wrap.scrollWidth - wrap.clientWidth)} px`,
        );
      if (
        scrolls !==
        (wrap.getAttribute("tabindex") === "0" &&
          wrap.getAttribute("role") === "region" &&
          Boolean(wrap.getAttribute("aria-label")))
      )
        problems.push(
          `preview scroll stop wrong (scrolls: ${String(scrolls)})`,
        );
    }
    // Price preview counts: each label and figure stays in its own tile.
    // The board draws the counts two by two at every width.
    for (const grid of document.querySelectorAll(".discount-tiles")) {
      const columns = new Set(
        [...grid.children].map((tile) =>
          Math.round(tile.getBoundingClientRect().left),
        ),
      ).size;
      if (columns !== 2) problems.push(`tiles in ${String(columns)} columns`);
    }
    for (const tile of document.querySelectorAll(".discount-tiles > div")) {
      const box = tile.getBoundingClientRect();
      for (const text of tile.querySelectorAll("dt, dd")) {
        const range = document.createRange();
        range.selectNodeContents(text);
        for (const rect of range.getClientRects())
          if (rect.left < box.left - 1 || rect.right > box.right + 1) {
            problems.push(`past its tile: ${text.textContent}`);
            break;
          }
      }
    }
    for (const field of document.querySelectorAll<HTMLInputElement>(
      '.discount-schedule input[type="datetime-local"]',
    ))
      if (field.getBoundingClientRect().width < 200)
        problems.push(`date field too narrow: ${String(field.clientWidth)}`);
    return problems;
  });
}

for (const lang of ["en", "ar", "fr", "ru"])
  test(`discount editor choices stay inside their cards in ${lang}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "desktop", "tablet and desktop widths");
    for (const path of [
      "/admin/discounts/new",
      "/admin/discounts/00000000-0000-4000-8000-000000000001",
    ]) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${origin}${path}?lang=${lang}`);
      await expect(page.locator(".discount-schedule")).toBeVisible();
      if (path.endsWith("0001"))
        await expect(page.locator(".discount-tiles")).toBeVisible();
      for (const width of [768, 900, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await choicesInside(page),
          `${path} at ${String(width)}`,
        ).toEqual([]);
      }
    }
  });
