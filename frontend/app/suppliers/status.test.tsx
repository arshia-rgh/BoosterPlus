import { expect, it } from "vitest";
import { createTranslator } from "../i18n/runtime";
import { availabilityLabel } from "./status";
const t = createTranslator(
  "fr",
  {
    fr: {
      suppliers: {
        status: {
          available: "Disponible",
          unavailable: "Indisponible",
          notChecked: "Disponibilité non vérifiée",
          couldNotCheck: "Impossible de vérifier la disponibilité",
        },
      },
    },
  },
  "shop",
);
it("localizes supplier availability from another namespace while retaining unchecked and failed states", () => {
  expect(availabilityLabel("available", true, t)).toBe("Disponible");
  expect(availabilityLabel("unavailable", true, t)).toBe("Indisponible");
  expect(availabilityLabel("unknown", false, t)).toBe(
    "Disponibilité non vérifiée",
  );
  expect(availabilityLabel("unknown", true, t)).toBe(
    "Impossible de vérifier la disponibilité",
  );
  expect(availabilityLabel("unknown", false)).toBe("Availability not checked");
});
