import type { Definition } from "./model";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";

export const instantDeliveryNames = {
  id: "Instant top-up",
  code: "Instant code delivery",
  account: "Account sign-in · 24–72 hours",
};

// Retain positive ranges in historical publications and accepted snapshots.
export function instantDeliveryLabel(
  method: keyof typeof instantDeliveryNames,
  t: Translator,
) {
  return t(`shop:deliveryMethod.${method}`, {
    defaultValue:
      new Map(Object.entries(instantDeliveryNames)).get(method) ??
      instantDeliveryNames.account,
  });
}
export function productDeliveryLabel(
  value: Definition,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string {
  if (value.supplier) {
    if (value.supplier.method === "account")
      return instantDeliveryLabel("account", t);
    if (
      value.policy.delivery_min_hours === 0 &&
      value.policy.delivery_max_hours === 0
    )
      return instantDeliveryLabel(value.supplier.method, t);
  }
  const { formatNumber } = createFormatters(locale);
  return t("shop:deliveryMethod.hours", {
    defaultValue: "{{minimum}}–{{maximum}} hours",
    minimum: formatNumber(value.policy.delivery_min_hours),
    maximum: formatNumber(value.policy.delivery_max_hours),
  });
}

export function supplierContractDelivery(
  basis?: string,
  t: Translator = createTranslator(),
): string | null {
  switch (basis) {
    case "supplier_instant_id_v1":
      return instantDeliveryLabel("id", t);
    case "supplier_instant_code_v1":
      return instantDeliveryLabel("code", t);
    case "supplier_account_24_72_v1":
      return instantDeliveryLabel("account", t);
    default:
      return null;
  }
}
