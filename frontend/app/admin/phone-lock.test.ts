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
  const access = readFileSync("app/admin/user-controls.tsx", "utf8");
  const wanted = readFileSync("app/resale/wanted-admin.tsx", "utf8");
  // Card #574: the catalog create entry is the card's header button.
  expect(catalog).toMatch(
    /<span data-edit-entry>\s*<button[\s\S]{0,600}Create a game draft/,
  );
  expect(shop).toMatch(
    /<span data-edit-entry>\s*<button[\s\S]{0,600}Save product draft/,
  );
  expect(inventory).toMatch(
    /id="account-inventory-add"[\s\S]{0,80}data-edit-entry/,
  );
  expect(news).toMatch(/<Link\s+data-edit-entry[\s\S]{0,400}New article draft/);
  // Card #573: the staff entry points are header and row links that open
  // dialogs; Manage access keeps its sign-out and suspension buttons marked.
  expect(directory).toMatch(
    /staff-row-buttons" data-edit-entry>[\s\S]{0,400}Add staff access/,
  );
  expect(directory).toMatch(
    /data-edit-entry\s+to=\{roleRecord\.href\(user\.id\)\}[\s\S]{0,400}Change role/,
  );
  expect(access).toMatch(
    /staff-dialog-actions" data-edit-entry>[\s\S]{0,800}Revoke all active sessions[\s\S]{0,900}Suspend account/,
  );
  expect(wanted).toMatch(/wanted-add" data-edit-entry/);
  expect(wanted).toMatch(/wanted-row-actions" data-edit-entry/);
});

it("covers the round-10 entries too: create links, create panels, moderation, privacy, calendar and row menus (H1)", () => {
  const shop = readFileSync("app/shop/list.tsx", "utf8");
  const discounts = readFileSync("app/discounts/admin-list.tsx", "utf8");
  const reviews = readFileSync("app/reviews/admin.tsx", "utf8");
  const privacy = readFileSync("app/privacy/pages.tsx", "utf8");
  const calendar = readFileSync("app/fulfillment/calendar.tsx", "utf8");
  const table = readFileSync("app/ui/data-table.tsx", "utf8");
  expect(shop).toMatch(/<Link\s+data-edit-entry[\s\S]{0,400}New product draft/);
  expect(shop).toMatch(
    /className="staff-dialog shop-create"[\s\S]{0,80}data-edit-entry/,
  );
  expect(discounts).toMatch(/<Link\s+data-edit-entry[\s\S]{0,400}New discount/);
  expect(reviews).toMatch(
    // The heading text may be a localized t() call with its English default.
    /<PhoneEditNote \/>\s*<section\s+className="review-decision"\s+data-edit-entry[\s\S]{0,240}Publication decision/,
  );
  // Card #564: the form and its recent-check hint, with the phone note.
  expect(privacy).toMatch(
    /<PhoneEditNote \/>\s*<div data-edit-entry>\s*\{form\}/,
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
it("keeps a direct link to a staff dialog read-only on a phone (card #573)", () => {
  // `?add=staff` and `?change-role=` open the dialog without the hidden
  // entry link, so the dialog's own submit is marked too.
  const invitation = readFileSync("app/admin/staff-invitation.tsx", "utf8");
  const access = readFileSync("app/admin/user-controls.tsx", "utf8");
  expect(invitation).toMatch(
    /<PhoneEditNote \/>\s*<div data-edit-entry>\s*<Form/,
  );
  expect(access).toMatch(/<Button\s+data-edit-entry\s+type="submit"/);
});
it("says why media, alert and job actions are hidden on a phone (card #573)", () => {
  expect(readFileSync("app/admin/directories.tsx", "utf8")).toContain(
    "<PhoneEditNote />",
  );
  expect(readFileSync("app/operations/jobs.tsx", "utf8")).toContain(
    "<PhoneEditNote />",
  );
});
