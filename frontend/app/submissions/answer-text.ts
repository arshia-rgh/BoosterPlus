import { optionsFor, type Answers, type Configuration } from "../catalog/model";
import { selectedLabel } from "../experience/selection-summary";
import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";

type Field = Parameters<typeof optionsFor>[0];

/** A saved answer in words. One with nothing in it says so. */
export function answerText(
  field: Field,
  answer: Answers[string] | undefined,
  config: Configuration,
  t: Translator,
  locale: Locale,
) {
  return (
    selectedLabel(answer, optionsFor(field, config), t, locale).trim() ||
    (typeof answer === "object"
      ? t("submissions:sellDialog.noSkinGroups", {
          defaultValue: "No skin groups",
        })
      : t("submissions:workspace.notProvided", {
          defaultValue: "Not provided",
        }))
  );
}
