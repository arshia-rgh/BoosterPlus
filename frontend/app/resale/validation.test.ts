import { expect, it } from "vitest";
import { sellerIssues, productIssues } from "./validation";
import type { SellerTerms, Product } from "./model";
const terms: SellerTerms = {
  model: "consignment",
  currency: "usdtbsc",
  network: "bsc",
  amount: "9.000000",
  commission: {
    version: "account_commission_v1",
    base_minor: "1000",
    fee_minor: "100",
    net_minor: "900",
    rate: "1",
    rate_source: "Synthetic quote",
    quoted_at: "2026-10-08T00:00:00Z",
    net_amount: "9.000000",
  },
  proceeds_basis: "The exact agreed net proceeds",
  fees: "The agreed fees are described here",
  transfer_requirements: "Complete protected ownership transfer",
  dispute_terms: "The agreed dispute review procedure",
  withdrawal_terms: "The agreed withdrawal procedure",
  payout_delay_hours: 0,
  payout_deadline_hours: 48,
};
const product: Product = {
  title: "Reviewed account",
  description: "A complete reviewed account description",
  region: "Europe",
  rank: "Advanced",
  currency: "USD",
  amount_minor: "1050",
  commission: {
    version: "account_commission_v1",
    base_minor: "1000",
    fee_minor: "50",
    total_minor: "1050",
  },
  attributes: [],
  media_ids: [],
  sale_terms: terms.proceeds_basis,
  transfer_requirements: terms.transfer_requirements,
  dispute_terms: terms.dispute_terms,
  acknowledgement_terms: terms.withdrawal_terms,
  dispute_hours: 24,
  delivery_min_hours: 1,
  delivery_max_hours: 24,
};
it("validates exact provider decimals and order of payout obligations", () => {
  const now = Date.parse("2026-10-08T00:00:00Z"),
    expires = "2026-10-09T00:00:00Z";
  expect(sellerIssues(terms, expires, now)).toEqual([]);
  expect(sellerIssues({ ...terms, amount: "1e-8" }, expires, now)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ path: "terms.commission.base_minor" }),
    ]),
  );
  for (const amount of [
    "0",
    "0e5",
    "1e100",
    "1.2.3",
    "Infinity",
    "-1",
    "1".repeat(41),
  ])
    expect(sellerIssues({ ...terms, amount }, expires, now)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "terms.commission.base_minor" }),
      ]),
    );
  expect(
    sellerIssues({ ...terms, payout_delay_hours: 48 }, expires, now),
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ path: "terms.payout_deadline_hours" }),
    ]),
  );
  expect(sellerIssues(terms, "bad", now)).toEqual(
    expect.arrayContaining([expect.objectContaining({ path: "expires_at" })]),
  );
});
it("reports only the price while there is none to quote", () => {
  const now = Date.parse("2026-10-08T00:00:00Z");
  expect(
    sellerIssues(
      { ...terms, amount: "", commission: undefined },
      "2026-10-09T00:00:00Z",
      now,
    ).map((issue) => issue.path),
  ).toEqual(["terms.commission.base_minor"]);
});
it("reports faults in the order of the proposal form", () => {
  const now = Date.parse("2026-10-08T00:00:00Z");
  expect(
    sellerIssues(
      {
        ...terms,
        amount: "",
        commission: undefined,
        payout_delay_hours: -1,
        proceeds_basis: "",
        withdrawal_terms: "",
      },
      "",
      now,
    )
      .map((issue) => issue.path)
      .filter((path, index, all) => all.indexOf(path) === index),
  ).toEqual([
    "terms.commission.base_minor",
    "terms.payout_delay_hours",
    "expires_at",
    "terms.proceeds_basis",
    "terms.withdrawal_terms",
  ]);
});
it("validates listing bounds, duplicate labels and Unicode using server code-point limits", () => {
  expect(productIssues(product)).toEqual([]);
  expect(productIssues({ ...product, title: "🎮".repeat(120) })).toEqual([]);
  const invalid = productIssues({
    ...product,
    delivery_max_hours: 0,
    dispute_hours: Number.NaN,
    amount_minor: "1.2",
    attributes: [
      { label: "Rank", value: "One" },
      { label: "Rank", value: "Two" },
    ],
  });
  expect(invalid.map((issue) => issue.path)).toEqual(
    expect.arrayContaining([
      "product.delivery_max_hours",
      "product.dispute_hours",
      "product.commission.base_minor",
      "product.attributes.1.label",
    ]),
  );
});

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
it("checks staff-built listing media like the server: thumbnail, four pictures, exclusivity", () => {
  const paths = (value: Product, publish = false) =>
    productIssues(value, publish).map((issue) => [issue.path, issue.message]);
  // No media remains valid, as before.
  expect(paths(product, true)).toEqual([]);
  expect(paths({ ...product, picture_ids: [uuid(1)] })).toContainEqual([
    "product.thumbnail_id",
    "Add a card picture.",
  ]);
  expect(paths({ ...product, video_id: uuid(9) })).toContainEqual([
    "product.thumbnail_id",
    "Add a card picture.",
  ]);
  expect(
    paths({
      ...product,
      thumbnail_id: uuid(1),
      picture_ids: [2, 3, 4, 5, 6].map(uuid),
    }),
  ).toContainEqual(["product.picture_ids", "Keep up to 4 pictures."]);
  expect(
    paths({ ...product, thumbnail_id: uuid(1), picture_ids: [uuid(1)] }),
  ).toContainEqual([
    "product.picture_ids",
    "Choose valid pictures that differ from each other and the card picture.",
  ]);
  expect(
    paths({
      ...product,
      thumbnail_id: uuid(1),
      media_ids: [uuid(7)],
      cover_media_id: uuid(7),
    }),
  ).toContainEqual([
    "product.media_ids",
    "Remove the earlier gallery before adding listing media.",
  ]);
  expect(
    paths(
      {
        ...product,
        thumbnail_id: uuid(1),
        picture_ids: [2, 3, 4, 5].map(uuid),
        video_id: uuid(9),
      },
      true,
    ),
  ).toEqual([]);
});

it("blocks publishing an earlier gallery with more than four pictures", () => {
  const earlier = { ...product, media_ids: [1, 2, 3, 4, 5].map(uuid) };
  earlier.cover_media_id = uuid(1);
  expect(productIssues(earlier)).toEqual([]);
  expect(productIssues(earlier, true)).toEqual([
    { path: "product.media_ids", message: "Keep up to 4 pictures." },
  ]);
  expect(
    productIssues(
      { ...earlier, media_ids: earlier.media_ids.slice(0, 4) },
      true,
    ),
  ).toEqual([]);
});
