import { expect, it } from "vitest";
import { createTranslator } from "../i18n/runtime";
import { issueLabel } from "./model";
const t = createTranslator(
  "fr",
  {
    fr: {
      suppliers: {
        issues: {
          supplier_unavailable:
            "Actuellement indisponible chez le fournisseur.",
          unknown: "Détail à vérifier avant publication.",
        },
      },
    },
  },
  "other-module",
);
it("localizes fixed supplier review reasons and gives unknown codes a safe label", () => {
  expect(issueLabel("supplier_unavailable", t)).toBe(
    "Actuellement indisponible chez le fournisseur.",
  );
  expect(issueLabel("internal_future_code", t)).toBe(
    "Détail à vérifier avant publication.",
  );
});
