import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("app/admin/shell.css", "utf8");

it("hides edit entries below 768 and the phone View from 768, above any component display (R-088, G1)", () => {
  const overrides = css.slice(css.indexOf("@layer overrides"));
  expect(overrides).toMatch(
    /@media \(width < 768px\)\s*\{\s*\.admin-body \[data-edit-entry\]\s*\{\s*display: none;/,
  );
  expect(overrides).toMatch(
    /@media \(width >= 768px\)\s*\{\s*\.admin-body \[data-phone-only\]\s*\{\s*display: none;/,
  );
});

it("marks every phone-hidden entry point named in round 9 (G1)", () => {
  // Literal paths, one read per file.
  const catalog = readFileSync("app/catalog/admin.tsx", "utf8");
  const shop = readFileSync("app/shop/editor.tsx", "utf8");
  const inventory = readFileSync("app/resale/inventory.tsx", "utf8");
  const news = readFileSync("app/news/list.tsx", "utf8");
  const directory = readFileSync("app/admin/directory.tsx", "utf8");
  const wanted = readFileSync("app/resale/wanted-admin.tsx", "utf8");
  expect(catalog).toMatch(/className="catalog-create"\s+data-edit-entry/);
  expect(shop).toMatch(
    /<span data-edit-entry>\s*<Action[\s\S]{0,600}Save product draft/,
  );
  expect(inventory).toMatch(
    /id="account-inventory-add"[\s\S]{0,80}data-edit-entry/,
  );
  expect(news).toMatch(/className="ui-button"\s+data-edit-entry/);
  expect(directory).toMatch(/staff-invitation-disclosure"\s+data-edit-entry/);
  expect(wanted).toMatch(/wanted-add" data-edit-entry/);
  expect(wanted).toMatch(/wanted-row-actions" data-edit-entry/);
});

it("covers the round-10 entries too: create links, create panels, moderation, privacy, calendar and row menus (H1)", () => {
  const shop = readFileSync("app/shop/list.tsx", "utf8");
  const discounts = readFileSync("app/discounts/admin-list.tsx", "utf8");
  const reviews = readFileSync("app/reviews/pages.tsx", "utf8");
  const privacy = readFileSync("app/privacy/pages.tsx", "utf8");
  const calendar = readFileSync("app/fulfillment/calendar.tsx", "utf8");
  const table = readFileSync("app/ui/data-table.tsx", "utf8");
  expect(shop).toMatch(/<Link\s+data-edit-entry[\s\S]{0,400}New product draft/);
  expect(shop).toMatch(/className="shop-create"[\s\S]{0,80}data-edit-entry/);
  expect(discounts).toMatch(/<Link\s+data-edit-entry[\s\S]{0,400}New discount/);
  expect(reviews).toMatch(
    // The heading text may be a localized t() call with its English default.
    /catalog-section" data-edit-entry>\s*<h2 className="section-heading">[\s\S]{0,120}Publication decision/,
  );
  expect(privacy).toMatch(
    /admin \? <div data-edit-entry>\{form\}<\/div> : form/,
  );
  // Card #567: Add availability and the staffing-profile column.
  expect(calendar).toMatch(/<div data-edit-entry>\s*<Card>/);
  expect(calendar).toMatch(/className="work-col" data-edit-entry/);
  expect(calendar).toMatch(/<span data-edit-entry>\s*<RemoveWindow/);
  expect(
    table.match(/data-table-action-cell"[\s\S]{0,40}data-edit-entry/g),
  ).toHaveLength(2);
});

it("hides a locked editor's whole record content, so a direct ?section= link shows nothing to edit (H1)", () => {
  expect(css).toMatch(
    /\[data-editor-locked\]\s*:is\(\[data-editor-region\], \.record-sections, \.record-content\)\s*\{\s*display: none;/,
  );
});
