import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { consentIssue } from "./consent-issue";

// Card #644: every unticked consent box says the canvas wording, in every
// catalog.
it("names a missing tick with the canvas wording in every language", async () => {
  const issue = consentIssue("accept_terms").issues[0];
  expect(issue?.path).toBe("accept_terms");
  const message = issue?.message;
  if (!message || typeof message === "string") throw new Error("not localized");
  const expected: Record<Locale, string> = {
    en: "Tick this box to continue.",
    ar: "حدّد هذا المربع للمتابعة.",
    fr: "Cochez cette case pour continuer.",
    id: "Centang kotak ini untuk melanjutkan.",
    ja: "続行するにはこのボックスにチェックを入れてください。",
    ru: "Отметьте этот флажок, чтобы продолжить.",
    "zh-Hans": "请勾选此框以继续。",
  };
  for (const [locale, text] of Object.entries(expected) as [Locale, string][])
    expect(
      createTranslator(locale, await loadResources(locale, ["ui"]))(
        message.key,
        message,
      ),
    ).toBe(text);
});
