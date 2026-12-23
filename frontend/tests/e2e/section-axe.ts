import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Round 31: a record's `?section=` tabs each render their own content, so axe
 * runs on every tab, not only the default one. Visits each tab of the record
 * page that is open, checks heading order and unique landmarks, and returns
 * to where it started. Call it where nothing unsaved is on the page.
 */
export async function everySectionAxe(page: Page) {
  const start = page.url();
  // The record's own "… sections" nav; the Messages audience toggle reuses
  // the class but is a view inside a section. Redesigned pages use
  // `.tabs-list`, and a rebuilt staff record draws `.staff-tabs` in its card.
  const nav =
    'nav:is(:is(.record-sections, .tabs-list)[aria-label$=" sections"], .ui-card > .staff-tabs)';
  const links = page.locator(`${nav} a[href]`);
  await expect(links.first(), "record section tabs").toBeAttached();
  const tabs = await links.evaluateAll((links) =>
    links.map((link) => (link as HTMLAnchorElement).href),
  );
  expect(tabs.length, "record section tabs").toBeGreaterThan(0);
  for (const tab of tabs) {
    await page.goto(tab);
    await expect(page.locator(`${nav} a[aria-current="page"]`)).toHaveAttribute(
      "href",
      new URL(tab).pathname + new URL(tab).search,
    );
    const { violations } = await new AxeBuilder({ page })
      .withRules(["heading-order", "landmark-unique"])
      .analyze();
    expect(violations, tab).toEqual([]);
  }
  await page.goto(start);
}
