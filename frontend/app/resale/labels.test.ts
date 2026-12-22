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

it("keeps the state lower case inside the account availability sentence", async () => {
  const t = createTranslator(
    "en",
    await loadResources("en", ["resale"]),
    "resale",
  );
  expect(resaleStatus("offered", t)).toBe("Offered");
  expect(resaleStatus("from-a-newer-server", t)).toBe("Needs review");
  expect(
    t("market.thisAccountIsItCannotBe", { state: resaleState("reserved", t) }),
  ).toBe("This account is reserved and can’t be reserved right now.");
});
