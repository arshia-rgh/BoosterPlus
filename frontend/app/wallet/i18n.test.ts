import { expect, it } from "vitest";
import { createTranslator } from "../i18n/runtime";
import { creditCategoryLabel, usd } from "./model";
const t = createTranslator("fr", {
  fr: {
    wallet: {
      model: { shop: "Boutique", unknownCategory: "Catégorie inconnue" },
    },
  },
});
it("localizes fixed credit categories and keeps unknown values safe", () => {
  expect(creditCategoryLabel("shop", t)).toBe("Boutique");
  expect(creditCategoryLabel("future_category", t)).toBe("Catégorie inconnue");
});
it("keeps USD as the actual currency for locale-specific balance display", () => {
  expect(usd("123456", "fr")).toContain("1 234,56");
  expect(usd("123456", "fr")).toMatch(/USD|\$US/);
});
