import { describe, expect, it } from "vitest";
import { createTranslator, loadResources } from "./runtime";
import englishServer from "./locales/en/server.json";
import { SUPPORTED_LOCALES } from "./locale";
import { localizeServerMessage } from "./server-messages";

const resources = await loadResources("ar", ["server", "server-extra"]);

describe("server validation presentation", () => {
  it("keeps unknown, authored and provider responses exact", () => {
    const t = createTranslator("ar", resources);
    for (const message of [
      "My authored rejection – 玩家",
      "unsupported_code_991",
      "Title must be 160 characters or fewer (currently bad).",
      "Secret label contains unsupported characters. Remove hidden control characters and try again.",
    ]) {
      expect(localizeServerMessage(message, t, "ar")).toBe(message);
    }
  });
  it("leaves a message exact where the page has no server catalog", () => {
    expect(
      localizeServerMessage(
        "This field is required.",
        createTranslator("ar", {}),
        "ar",
      ),
    ).toBe("This field is required.");
  });
  it("translates known validation copy at display without changing the source", () => {
    const issue = { path: "title", message: "This field is required." };
    const ar = localizeServerMessage(
      issue.message,
      createTranslator("ar", resources),
      "ar",
    );
    expect(ar).not.toBe(issue.message);
    expect(ar).toBe("هذا الحقل مطلوب.");
    expect(
      localizeServerMessage(issue.message, createTranslator("en", resources)),
    ).toBe(issue.message);
    expect(issue).toEqual({
      path: "title",
      message: "This field is required.",
    });
  });
  it.each(SUPPORTED_LOCALES)(
    "handles bounded templates and exact money in %s",
    async (locale) => {
      const t = createTranslator(
        locale,
        await loadResources(locale, ["server", "server-extra"]),
      );
      for (const [key, source] of Object.entries(englishServer.fields)) {
        const shown = localizeServerMessage(source, t, locale);
        expect(shown).toBe(t(`server:fields.${key}`));
        if (locale !== "en") expect(shown).not.toBe(source);
      }
      for (const text of [
        "Choose a win-rate option and enter valid percentages from 0 to 100. A range must go from lower to higher.",
        "Title must be 160 characters or fewer (currently 2100).",
        "Enter cover image attribution / rights before publication.",
        "Discounts above 40% need the owner. Enter 40 or less.",
        "Discounts above 90% are not allowed. Enter 90 or less.",
        "A fixed coupon can be at most 50% of the minimum subtotal. Raise the minimum subtotal or lower the amount.",
        "Choose up to 200 items.",
        "Exclude up to 40 items.",
        "Choose up to 20 games.",
        "Total can’t be lower than the 32 skins named below.",
        "Enter at most USD 9007199254740993.01, the agreed pay.",
      ]) {
        const result = localizeServerMessage(text, t, locale);
        expect(result).not.toMatch(/server-extra:|NaN|undefined/);
        if (locale === "en") expect(result).toBe(text);
        else expect(result).not.toBe(text);
      }
    },
  );
});
