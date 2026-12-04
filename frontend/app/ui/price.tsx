import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import { useI18n } from "../i18n/provider";
import "./price.css";
import "./primitives.css";
import "./primitives/badge.css";
import type { ReactNode } from "react";
import { minorAmount } from "./money";
import { LocalTime } from "./local-time";
import { PriceLineText } from "./price-line-text";
import {
  discountLineLabel,
  percentLabel,
  type PriceLine,
  type PriceLineDisplay,
} from "./price-line-label";

export { minorAmount, money } from "./money";
export { percentLabel, type PriceLine } from "./price-line-label";

/** Server price unit. Amounts are whole minor-unit strings computed by the API. */
export type PublicDiscount = {
  percent_off: number;
  amount_off_minor: string;
  ends_at?: string | undefined;
  token: string;
};
export type PriceView = {
  currency: string;
  amount_minor: string;
  original_minor?: string | undefined;
  discount?: PublicDiscount | undefined;
};

/** Keep the numeric token intact while currency may wrap at enlarged text. */
export function CurrencyAmount({
  currency,
  amount,
}: {
  currency: string;
  amount: string;
}) {
  const { formatMoneyTokens, dir } = useI18n("ui");
  const { currencyFirst, code, separator, number } = formatMoneyTokens(
    amount,
    currency,
  );
  const currencyToken = <span className="ui-money-currency">{code}</span>;
  const numberToken = <span className="ui-money-number">{number}</span>;
  return (
    <bdi dir={dir}>
      {currencyFirst ? currencyToken : numberToken}
      {separator ? " " : <wbr />}
      {currencyFirst ? numberToken : currencyToken}
    </bdi>
  );
}
/** Exact minor units as "12.34" (the same rule as `minorAmount`). */
export const minorDisplay = minorAmount;

/** The discount badge, "−20%" (DESIGN §6.6). Called only for an
 * authoritative positive saving or configured service offer. Prose uses
 * `percentLabel` instead. */
export function offLabel(
  percent: number,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string {
  return t("ui:price.off", {
    defaultValue: "−{{percent}}",
    percent: percentLabel(percent, locale),
  });
}
export function priceSaving(price: PriceView): PublicDiscount | undefined {
  return price.original_minor &&
    price.discount &&
    BigInt(price.original_minor) > BigInt(price.amount_minor) &&
    BigInt(price.discount.amount_off_minor) > 0n
    ? price.discount
    : undefined;
}
/** Variant option text spells out the discount; options can't strike text. */
export function discountOptionLabel(
  label: string,
  price: PriceView,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string {
  const formatMoney = createFormatters(locale).formatMoney;
  const now = formatMoney(price.amount_minor, price.currency);
  const saving = priceSaving(price);
  if (!saving || !price.original_minor) return `${label} · ${now}`;
  return t("ui:price.optionDiscount", {
    defaultValue: "{{label}} · {{now}} ({{discount}}, was {{original}})",
    label,
    now,
    discount: offLabel(saving.percent_off, t, locale),
    original: formatMoney(price.original_minor, price.currency),
  });
}

/**
 * New price, then the struck original and the badge. Hidden labels make the
 * reading order explicit because <s> is not reliably announced.
 */
export function DiscountedPrice({
  price,
  size = "card",
  tone,
  prefix,
  showSaving = false,
  showEnds = false,
  updating = false,
}: {
  price: PriceView;
  size?: "card" | "hero" | "summary" | "inline";
  tone?: "champagne";
  prefix?: ReactNode;
  showSaving?: boolean;
  showEnds?: boolean;
  updating?: boolean;
}) {
  const { t, locale, formatMoney } = useI18n("ui");
  const discount = priceSaving(price);
  return (
    <span
      className="ui-price"
      data-size={size}
      data-tone={tone}
      data-updating={updating ? "true" : undefined}
    >
      <span className="ui-price-now">
        {discount && (
          <span className="ui-visually-hidden">
            {t("price.discountedPrice", {
              defaultValue: "Discounted price,",
            })}{" "}
          </span>
        )}
        {prefix}
        <CurrencyAmount currency={price.currency} amount={price.amount_minor} />
      </span>
      {discount && price.original_minor && (
        <>
          <s className="ui-price-was">
            <span className="ui-visually-hidden">
              {t("price.originalPrice", {
                defaultValue: "Original price",
              })}{" "}
            </span>
            <CurrencyAmount
              currency={price.currency}
              amount={price.original_minor}
            />
          </s>
          <span className="ui-price-off badge" data-kind="discount">
            {offLabel(discount.percent_off, t, locale)}
          </span>
          {showSaving && (
            <span className="ui-price-save">
              {t("ui:price.youSave", {
                defaultValue: "You save {{amount}}",
                amount: formatMoney(discount.amount_off_minor, price.currency),
              })}
            </span>
          )}
          {showEnds && discount.ends_at && (
            <span className="ui-price-ends">
              {t("ui:price.discountEnds", { defaultValue: "Discount ends" })}{" "}
              <LocalTime value={discount.ends_at} style="date-time" />
            </span>
          )}
        </>
      )}
    </span>
  );
}

/** Small "−15%" tag for lists and service cards. */
export function OfferTag({ children }: { children: ReactNode }) {
  return (
    <span className="ui-offer-tag badge" data-kind="discount">
      {children}
    </span>
  );
}

/** Breakdown lines with a final total row; discount lines use the offer tone. */
export function PriceLines({
  currency,
  lines,
  lineLabel,
  totalLabel,
  total,
  struck,
  percent,
}: {
  currency: string;
  lines: PriceLine[];
  lineLabel?: (line: PriceLine) => PriceLineDisplay;
  totalLabel: string;
  total: string;
  struck?: string | undefined;
  percent?: number | undefined;
}) {
  const { t, locale } = useI18n("ui");
  const reduced = !!struck && BigInt(struck) > BigInt(total);
  return (
    <dl className="ui-price-lines">
      {lines.map((line) => (
        <div
          key={line.key}
          data-kind={line.key === "discount" ? "discount" : undefined}
        >
          <dt>
            <PriceLineText
              value={
                lineLabel
                  ? lineLabel(line)
                  : discountLineLabel(line, percent, t, locale)
              }
            />
          </dt>
          <dd>
            <span className="ui-money">
              <CurrencyAmount currency={currency} amount={line.amount_minor} />
            </span>
          </dd>
        </div>
      ))}
      <div data-kind="total">
        <dt>{totalLabel}</dt>
        <dd>
          {reduced && struck && (
            <s className="ui-money">
              <span className="ui-visually-hidden">
                {t("price.originalTotal", {
                  defaultValue: "Original total",
                })}{" "}
              </span>
              <CurrencyAmount currency={currency} amount={struck} />
            </s>
          )}
          <span className="ui-money">
            <CurrencyAmount currency={currency} amount={total} />
          </span>
          {reduced && percent !== undefined && (
            <span className="ui-price-off badge" data-kind="discount">
              {offLabel(percent, t, locale)}
            </span>
          )}
        </dd>
      </div>
    </dl>
  );
}
