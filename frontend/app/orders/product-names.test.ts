import { expect, it } from "vitest";
import type { Release } from "../catalog/model";
import { productName } from "./product-names";

const release = {
  configuration: {
    packages: [{ key: "epic_to_legend", name: "Epic to Legend" }],
    services: [{ key: "rank", name: "Rank boost" }],
  },
} as unknown as Release;
const base = { slug: "mobile-legends", service: "rank", package: "" };

it("names packages and custom boosts from the catalog (R-075, R-076)", () => {
  expect(
    productName(
      { ...base, kind: "package", package: "epic_to_legend" },
      release,
    ),
  ).toBe("Epic to Legend");
  expect(productName({ ...base, kind: "custom" }, release)).toBe("Rank boost");
});

it("falls back to the order kind when the catalog has no name", () => {
  expect(productName({ ...base, kind: "custom" }, undefined)).toBe(
    "Custom boost",
  );
  expect(
    productName({ ...base, kind: "package", package: "gone" }, release),
  ).toBe("Fixed package");
  expect(productName({ ...base, kind: "shop" }, release)).toBe("Shop purchase");
});

it("names every kind from the backend's title first (H3, round 10)", () => {
  expect(
    productName(
      { ...base, kind: "shop", title: "514 Diamonds · Indonesia" },
      undefined,
    ),
  ).toBe("514 Diamonds\u00a0· Indonesia");
  expect(
    productName(
      {
        ...base,
        kind: "package",
        package: "epic_to_legend",
        title: "Epic to Legend · Standard",
      },
      release,
    ),
  ).toBe("Epic to Legend\u00a0· Standard");
  // A blank title is no title.
  expect(
    productName({ ...base, kind: "account", title: "  " }, undefined),
  ).toBe("Account purchase");
});
