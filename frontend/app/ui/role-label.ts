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
      // Sales name the side that acted, not the account's role.
      ["seller", t("ui:roles.seller", { defaultValue: "seller" })],
      ["staff", t("ui:roles.staff", { defaultValue: "staff" })],
      ["system", t("ui:roles.system", { defaultValue: "system" })],
    ]).get(value) ?? t("ui:unknown", { defaultValue: "Unknown" })
  );
}
