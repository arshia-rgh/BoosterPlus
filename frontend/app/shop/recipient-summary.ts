import { createTranslator, type Translator } from "../i18n/runtime";
/** Show enough of a delivery identifier to check it without repeating it in full. */
export function maskedRecipient(
  value: string,
  t: Translator = createTranslator("en", undefined, "shop"),
) {
  if (!value)
    return t("shop:recipientSummary.notProvided", {
      defaultValue: "Not provided",
    });
  const characters = Array.from(value);
  return "••••" + (characters.length > 2 ? characters.slice(-2).join("") : "");
}
