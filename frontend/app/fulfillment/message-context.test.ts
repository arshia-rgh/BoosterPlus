import { expect, it } from "vitest";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { createTranslator, loadResources } from "../i18n/runtime";
it.each(SUPPORTED_LOCALES)(
  "keeps action labels, instructions and references distinct in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["fulfillment"]),
      "fulfillment",
    );
    expect(t("availabilityEditor.reviewDates").length).toBeLessThan(
      t("availabilityEditor.reviewDatesInstructions").length,
    );
    expect(t("availabilityEditor.reviewDates")).not.toContain("overlaps");
    expect(t("boosterWorkspace.assignment")).not.toContain("{{id}}");
    expect(
      t("boosterWorkspace.assignmentReference", { id: "work-reference" }),
    ).toContain("work-reference");
  },
);
