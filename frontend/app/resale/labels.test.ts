import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import { resaleState, resaleStatus } from "./labels";

const statuses = [
  "offered",
  "accepted",
  "declined",
  "withdrawn",
  "superseded",
  "pending",
  "delivered",
  "acknowledged",
  "from-a-newer-server",
];

it.each(["en", "ar", "fr", "id", "ja", "ru", "zh-Hans"] as const)(
  "starts every %s offer and transfer status with a capital",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["resale"]),
      "resale",
    );
    for (const status of statuses) {
      const label = resaleStatus(status, t);
      expect(label.charAt(0)).toBe(label.charAt(0).toLocaleUpperCase(locale));
    }
  },
);

it("names an offer’s status and an account’s state", async () => {
  const t = createTranslator(
    "en",
    await loadResources("en", ["resale"]),
    "resale",
  );
  expect(resaleStatus("offered", t)).toBe("Offered");
  expect(resaleStatus("from-a-newer-server", t)).toBe("Needs review");
  // The status pill gives the state its capital.
  expect(resaleState("reserved", t)).toBe("reserved");
});
