import { useI18n } from "../i18n/provider";
import {
  DiscountedPrice,
  minorAmount,
  offLabel,
  priceSaving,
  type PriceView,
} from "./price";
import "./price-range.css";

const original = (p: PriceView) =>
  priceSaving(p) ? (p.original_minor ?? p.amount_minor) : p.amount_minor;
const compare = (a: string, b: string) =>
  BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0;

/** Summarize exact server prices without inventing a common original price.
 * Mixed discounts retain the original belonging to each displayed endpoint. */
export function PriceRange({
  prices,
  detail = false,
}: {
  prices: PriceView[];
  detail?: boolean;
}) {
  const { t, locale, formatMoney } = useI18n("ui");
  const range = (currency: string, low: string, high: string) =>
    `${formatMoney(low, currency)}${low === high ? "" : ` – ${locale === "en" ? minorAmount(high) : formatMoney(high, currency)}`}`;
  const groups = new Map<string, PriceView[]>();
  for (const p of prices) {
    if (!/^[1-9][0-9]*$/.test(p.amount_minor)) continue;
    const values = groups.get(p.currency) ?? [];
    values.push(p);
    groups.set(p.currency, values);
  }
  return (
    <div className="ui-price-range" data-detail={detail}>
      {[...groups].map(([currency, values]) => {
        const sorted = [...values].sort((a, b) =>
          compare(a.amount_minor, b.amount_minor),
        );
        const low = sorted[0],
          high = sorted.at(-1);
        if (!low || !high) return null;
        const current = range(currency, low.amount_minor, high.amount_minor);
        if (!values.some((p) => priceSaving(p)))
          return <strong key={currency}>{current}</strong>;
        const samePrice = values.every(
          (p) =>
            p.amount_minor === low.amount_minor &&
            original(p) === original(low) &&
            p.discount?.percent_off === low.discount?.percent_off,
        );
        if (samePrice)
          return (
            <DiscountedPrice
              key={currency}
              price={low}
              size={detail ? "summary" : "card"}
              tone="champagne"
            />
          );
        const regular = [...values].sort((a, b) =>
          compare(original(a), original(b)),
        );
        const uniform =
          priceSaving(low) &&
          values.every(
            (p) =>
              priceSaving(p)?.percent_off === low.discount?.percent_off &&
              priceSaving(p),
          ) &&
          original(regular[0] ?? low) === original(low) &&
          original(regular.at(-1) ?? high) === original(high);
        if (uniform && low.discount)
          return (
            <div key={currency} className="ui-price-range-uniform">
              <strong>
                <span className="ui-visually-hidden">
                  {t("ui:priceRange.discountedRange", {
                    defaultValue: "Discounted price range,",
                  })}{" "}
                </span>
                {current}
              </strong>
              <span className="ui-price-range-reference">
                <s>
                  <span className="ui-visually-hidden">
                    {t("ui:priceRange.originalRange", {
                      defaultValue: "Original price range,",
                    })}{" "}
                  </span>
                  {range(currency, original(low), original(high))}
                </s>
                <span className="ui-price-off badge" data-kind="discount">
                  {offLabel(low.discount.percent_off, t, locale)}
                </span>
              </span>
            </div>
          );
        if (low.amount_minor === high.amount_minor)
          return (
            <div key={currency}>
              <strong>{current}</strong>
              <small>
                {t("priceRange.discountVariesByOption", {
                  defaultValue: "Discount varies by option",
                })}
              </small>
            </div>
          );
        return (
          <div key={currency} className="ui-price-range-endpoints">
            <div>
              <small>
                {t("priceRange.lowestOption", {
                  defaultValue: "Lowest option",
                })}
              </small>
              <DiscountedPrice price={low} size="card" tone="champagne" />
            </div>
            <div>
              <small>
                {t("priceRange.highestOption", {
                  defaultValue: "Highest option",
                })}
              </small>
              <DiscountedPrice price={high} size="card" tone="champagne" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
