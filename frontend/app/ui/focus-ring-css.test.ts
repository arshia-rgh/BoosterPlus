import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Card #758: one ring everywhere (DESIGN §6): 2 px --focus, 2 px away.
it("draws the focus ring 2 px wide and 2 px away, in --focus", () => {
  expect(readFileSync("app/ui/base.css", "utf8")).toMatch(
    /\n {2}:focus-visible \{\s*outline: 2px solid var\(--focus\);\s*outline-offset: 2px;\s*\}/,
  );
});

it("lets no sheet staff pages use widen, recolour or move the ring away", () => {
  const sheets = [
    readFileSync("app/admin/admin.css", "utf8"),
    readFileSync("app/admin/operations.css", "utf8"),
    readFileSync("app/admin/shell.css", "utf8"),
    readFileSync("app/catalog/admin-workspace.css", "utf8"),
    readFileSync("app/catalog/form-rhythm.css", "utf8"),
    readFileSync("app/discounts/discounts.css", "utf8"),
    readFileSync("app/resale/ownership.css", "utf8"),
    readFileSync("app/resale/wanted-admin.css", "utf8"),
    readFileSync("app/shop/shop.css", "utf8"),
    readFileSync("app/site/content-editor.css", "utf8"),
    readFileSync("app/suppliers/routing-review.css", "utf8"),
    readFileSync("app/support/forms/forms.css", "utf8"),
    readFileSync("app/ui/identity-ref.css", "utf8"),
    readFileSync("app/ui/list-filters.css", "utf8"),
  ].join("\n");
  const rings = sheets.match(/outline: (?!none|0;).*;/g) ?? [];
  expect(new Set(rings)).toEqual(new Set(["outline: 2px solid var(--focus);"]));
  // Clipped controls may draw it inside (a negative offset).
  const offsets = sheets.match(/outline-offset: (?!-).*;/g) ?? [];
  expect(new Set(offsets)).toEqual(new Set(["outline-offset: 2px;"]));
});
