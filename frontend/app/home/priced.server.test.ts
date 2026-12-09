import { expect, it } from "vitest";
import { configurationSchema, type Release } from "../catalog/model";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { supplierProduct } from "../../tests/fixtures/supplier-shop/data";
import { pricedItems, spread } from "./priced.server";

const release = (): Release =>
  ({
    id: "release-1",
    slug: "mobile-legends",
    configuration: configurationSchema.parse(prepared.configuration),
  }) as Release;
const product = (id: string, slug = "mobile-legends", available = true) => {
  const item = supplierProduct("id");
  item.id = id;
  item.game_slug = slug;
  item.supplier_available = available;
  return item;
};
const open = { boost: true, shop: true };

it("shares one row of four between packages and shop items (card #384)", () => {
  const items = pricedItems(
    "mobile-legends",
    release(),
    ["a", "b", "c", "d", "e"].map((id) => product(id)),
    open,
  );
  expect(items?.packages.map((item) => item.pack.key)).toEqual([
    "package_1",
    "epic_to_legend",
  ]);
  // Spread over the shop's order: the first and the last.
  expect(items?.shop.map((item) => item.id)).toEqual(["a", "e"]);
  const climb = items?.packages[1];
  expect(climb?.route).toEqual({ from: "Epic V", to: "Legend V" });
  // Only the band's facts travel: no package description.
  expect(climb?.pack.description).toBe("");
});

it("fills the row with one kind when the other has none", () => {
  expect(
    pricedItems("mobile-legends", release(), [], open)?.packages,
  ).toHaveLength(4);
  const shopOnly = pricedItems(
    "mobile-legends",
    null,
    ["a", "b", "c", "d", "e", "f", "g"].map((id) => product(id)),
    open,
  );
  expect(shopOnly?.packages).toEqual([]);
  expect(shopOnly?.shop.map((item) => item.id)).toEqual(["a", "c", "e", "g"]);
});

it("shows only active services, orderable packages and available items of this game", () => {
  const current = release();
  // A package still under review has no preset answers: never shown.
  for (const pack of current.configuration.packages)
    for (const variant of pack.variants) delete variant.preset_answers;
  const items = [
    product("sold-out", "mobile-legends", false),
    product("other-game", "dota-2"),
  ];
  expect(pricedItems("mobile-legends", current, items, open)).toBeNull();
  // Boosting or the shop not active: their items are left out.
  expect(
    pricedItems("mobile-legends", release(), [product("a")], {
      boost: false,
      shop: false,
    }),
  ).toBeNull();
  // Another game's release never fills this game's band.
  expect(
    pricedItems("dota-2", release(), [], { boost: true, shop: false }),
  ).toBeNull();
});

it("spreads a pick evenly and keeps a short list whole", () => {
  expect(spread([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([1, 4, 7]);
  expect(spread([1, 2], 4)).toEqual([1, 2]);
  expect(spread([1, 2, 3], 1)).toEqual([1]);
  expect(spread([1, 2, 3], 0)).toEqual([]);
});
