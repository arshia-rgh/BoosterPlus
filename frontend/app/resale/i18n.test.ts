import { expect, it } from "vitest";
import { createTranslator } from "../i18n/runtime";
import { lowerSkinTotal, listingMediaIssues } from "./validation";
import { ownershipLabel, saleOutcome } from "./ownership";
import type { Product } from "./model";
const t = createTranslator(
  "fr",
  {
    fr: {
      resale: {
        ownership: {
          pLAYORAOwned: "Propriété de PLAYORA",
          noSellerPayout: "Aucun paiement au vendeur.",
        },
        validation: {
          lowerSkinTotal:
            "Le total ne peut pas être inférieur aux {{count}} skins nommés.",
          addACardPicture: "Ajoutez une image de carte.",
        },
      },
    },
  },
  "other-module",
);
it("translates immutable ownership facts without inventing seller payment status", () => {
  expect(ownershipLabel("playora", t)).toBe("Propriété de PLAYORA");
  expect(saleOutcome("playora", t)).toBe("Aucun paiement au vendeur.");
});
it("localizes validation copy while preserving media requirements and field paths", () => {
  expect(lowerSkinTotal(2, t)).toBe(
    "Le total ne peut pas être inférieur aux 2 skins nommés.",
  );
  const product = {
    media_ids: [],
    cover_media_id: "",
    picture_ids: ["11111111-1111-4111-8111-111111111111"],
  } as unknown as Product;
  expect(listingMediaIssues(product, t)).toEqual([
    { path: "product.thumbnail_id", message: "Ajoutez une image de carte." },
  ]);
});
