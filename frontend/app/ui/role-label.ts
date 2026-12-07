import { createTranslator, type Translator } from "../i18n/runtime";
export function roleLabel(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["customer", t("ui:roles.customer", { defaultValue: "customer" })],
      ["booster", t("ui:roles.booster", { defaultValue: "booster" })],
      [
        "administrator",
        t("ui:roles.administrator", { defaultValue: "administrator" }),
      ],
      ["owner", t("ui:roles.owner", { defaultValue: "owner" })],
      ["support", t("ui:roles.support", { defaultValue: "support" })],
      ["media", t("ui:roles.media", { defaultValue: "media" })],
    ]).get(value) ?? t("ui:unknown", { defaultValue: "Unknown" })
  );
}
