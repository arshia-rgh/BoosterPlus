import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import type { Product } from "./model";
import { shortTime } from "../shop/price-format";

export function availabilityLabel(
  value: string,
  checked: boolean,
  t?: Translator,
) {
  const key =
    value === "available"
      ? "available"
      : value === "unavailable"
        ? "unavailable"
        : checked
          ? "couldNotCheck"
          : "notChecked";
  const label =
    value === "available"
      ? "Available"
      : value === "unavailable"
        ? "Unavailable"
        : checked
          ? "Couldn’t check availability"
          : "Availability not checked";
  return t ? t(`suppliers:status.${key}`, { defaultValue: label }) : label;
}
export function SupplierStatus({ product }: { product: Product }) {
  const { t, i18n, locale } = useI18n("suppliers");
  return (
    <p className="quiet supplier-status">
      <strong>
        {availabilityLabel(product.availability, !!product.checked_at, t)}
      </strong>
      {product.checked_at ? (
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="status.checkedAt"
          defaults=" · Checked <time/>"
          components={{
            time: (
              <time dateTime={product.checked_at}>
                {shortTime(product.checked_at, undefined, locale)}
              </time>
            ),
          }}
        />
      ) : (
        t("status.fromSavedCatalog", { defaultValue: " · From saved catalog" })
      )}
    </p>
  );
}
