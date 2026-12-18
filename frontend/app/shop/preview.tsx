import { ownedTerm } from "../i18n/owned-terms";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import ShopArtwork from "./artwork";
import { price } from "../catalog/model";
import type { Definition } from "./model";
import { productDeliveryLabel } from "./delivery-method";
import { ProductNotices } from "./product-notices";
import { formatQuantity } from "./price-format";
export function ProductPreview({
  value,
  notices,
}: {
  value: Definition;
  notices?: string[] | undefined;
}) {
  const { t, i18n, locale, formatNumber } = useI18n("shop");
  return (
    <article
      className="shop-preview"
      aria-label={t("preview.privateCustomerPreview", {
        defaultValue: "Private customer preview",
      })}
    >
      <p className="eyebrow">
        {t("preview.staffPreviewNotALiveOffer", {
          defaultValue: "Staff preview · not a live offer",
        })}
      </p>
      <ShopArtwork source={value.asset} alt={value.asset_alt} />
      {/* Staff-typed values take their own direction (an English term in
          Arabic keeps its full stop at the end). */}
      <h3 dir="auto">
        {value.title ||
          t("preview.untitledProduct", { defaultValue: "Untitled product" })}
      </h3>
      <p dir="auto">{value.description}</p>
      <ProductNotices notices={notices} />
      <p dir="auto">{value.category}</p>
      <ul>
        {value.variants.map((variant) => (
          <li key={variant.key}>
            <strong dir="auto">{variant.label || variant.key}</strong> ·{" "}
            {value.supplier ? (
              <Trans
                i18n={i18n}
                t={t}
                ns="shop"
                i18nKey="preview.supplierVariantSummary"
                defaults="<money>{{price}}</money> indicative total for {{quantity}} · {{region}} · {{delivery}} · Quantity {{minimum}}–{{maximum}} ({{step}}). A fresh price is confirmed before payment."
                values={{
                  price: price(
                    {
                      currency: variant.currency,
                      amount_minor: variant.unit_amount_minor,
                    },
                    t,
                    locale,
                  ),
                  quantity: formatQuantity(value.supplier.quantity.min, locale),
                  region: variant.region,
                  delivery: productDeliveryLabel(value, t, locale),
                  minimum: formatQuantity(value.supplier.quantity.min, locale),
                  maximum:
                    value.supplier.quantity.max === "0"
                      ? t("preview.noMaximum", { defaultValue: "no maximum" })
                      : formatQuantity(value.supplier.quantity.max, locale),
                  step:
                    value.supplier.quantity.step === "0"
                      ? t("preview.continuousQuantity", {
                          defaultValue: "continuous quantity",
                        })
                      : t("preview.quantityStep", {
                          defaultValue: "step {{step}}",
                          step: formatQuantity(
                            value.supplier.quantity.step,
                            locale,
                          ),
                        }),
                }}
                components={{ money: <span className="money" /> }}
              />
            ) : (
              <Trans
                i18n={i18n}
                t={t}
                ns="shop"
                i18nKey="preview.manualVariantSummary"
                defaults="<money>{{price}}</money> per item · {{region}} / {{platform}} / {{server}} · Quantity {{minimum}}–{{maximum}}"
                values={{
                  price: price(
                    {
                      currency: variant.currency,
                      amount_minor: variant.unit_amount_minor,
                    },
                    t,
                    locale,
                  ),
                  region: variant.region,
                  platform: variant.platform,
                  server: variant.server,
                  minimum: formatNumber(variant.min_quantity),
                  maximum: formatNumber(variant.max_quantity),
                }}
                components={{ money: <span className="money" /> }}
              />
            )}
            {!variant.enabled &&
              t("preview.notOfferedSuffix", { defaultValue: " · Not offered" })}
          </li>
        ))}
      </ul>
      <dl>
        <dt>
          {value.supplier
            ? t("preview.deliveryMethod", { defaultValue: "Delivery method" })
            : t("preview.estimatedDelivery", {
                defaultValue: "Estimated delivery",
              })}
        </dt>
        <dd>{productDeliveryLabel(value, t, locale)}</dd>
        <dt>{t("preview.delivery", { defaultValue: "Delivery" })}</dt>
        <dd>
          <bdi>
            {ownedTerm(value.policy.delivery_terms, t) ||
              t("preview.notSpecified", { defaultValue: "Not specified" })}
          </bdi>
        </dd>
        <dt>{t("preview.cancellation", { defaultValue: "Cancellation" })}</dt>
        <dd>
          <bdi>
            {ownedTerm(value.policy.cancellation_terms, t) ||
              t("preview.notSpecified", { defaultValue: "Not specified" })}
          </bdi>
        </dd>
        <dt>{t("preview.refunds", { defaultValue: "Refunds" })}</dt>
        <dd>
          <bdi>
            {ownedTerm(value.policy.refund_terms, t) ||
              t("preview.notSpecified", { defaultValue: "Not specified" })}
          </bdi>
        </dd>
        <dt>{t("preview.fees", { defaultValue: "Fees" })}</dt>
        <dd>
          <bdi>
            {ownedTerm(value.policy.fees, t) ||
              t("preview.notSpecified", { defaultValue: "Not specified" })}
          </bdi>
        </dd>
      </dl>
      <p>
        {t("preview.deliveryInformation", {
          defaultValue: "Delivery information: {{fields}}.",
          fields:
            (value.supplier?.fields.length ?? value.recipient.length)
              ? (value.supplier?.fields ?? value.recipient)
                  .map((field) =>
                    field.required
                      ? t("preview.requiredField", {
                          defaultValue: "{{label}} (required)",
                          label: field.label,
                        })
                      : t("preview.optionalField", {
                          defaultValue: "{{label}} (optional)",
                          label: field.label,
                        }),
                  )
                  .join(", ")
              : t("preview.noneRequested", { defaultValue: "None requested" }),
        })}
      </p>
    </article>
  );
}
