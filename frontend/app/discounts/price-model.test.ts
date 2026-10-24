import { expect, it } from "vitest";
import { priceViewSchema } from "./price-model";

it("accepts a positive server saving below one percent and rejects a zero saving", () => {
  const price = {
    currency: "USD",
    amount_minor: "100",
    original_minor: "101",
    discount: { percent_off: 0, amount_off_minor: "1", token: "tiny" },
  };
  expect(priceViewSchema.parse(price).discount?.percent_off).toBe(0);
  expect(
    priceViewSchema.safeParse({
      ...price,
      discount: { ...price.discount, amount_off_minor: "0" },
    }).success,
  ).toBe(false);
});
