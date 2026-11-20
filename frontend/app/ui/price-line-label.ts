import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import type { Translator } from "../i18n/runtime";

export type PriceLine = {
  key: string;
  label: string;
  amount_minor: string;
};

function formatPercent(percent: number, locale: Locale): string {
  if (locale === "en") return `${String(percent)}%`;
  return createFormatters(locale).formatNumber(percent / 100, {
    style: "percent",
    maximumFractionDigits: 15,
  });
}

/** A positive saving may be below the server's whole-percent precision. */
export function percentLabel(percent: number, locale: Locale = "en"): string {
  return percent === 0
    ? `<${formatPercent(1, locale)}`
    : formatPercent(percent, locale);
}

export function discountLineLabel(
  line: PriceLine,
  percent: number | undefined,
  t: Translator,
  locale: Locale,
) {
  if (line.key !== "discount") return line.label;
  if (
    (line.label === "Discount (0%)" ||
      (percent === 0 && line.label === "Discount")) &&
    BigInt(line.amount_minor) < 0n
  )
    return smallDiscountLabel(t, locale);
  if (percent !== undefined && line.label === `Discount (${String(percent)}%)`)
    return t("ui:price.lineDiscountPercent", {
      defaultValue: "Discount ({{percent}})",
      percent: formatPercent(percent, locale),
    });
  if (percent !== undefined && line.label === "Discount")
    return t("ui:price.lineDiscount", { defaultValue: "Discount" });
  return line.label;
}

type Saving = { percent_off: number; amount_off_minor: string };

function smallDiscountLabel(t: Translator, locale: Locale) {
  return t("ui:price.discountSmall", {
    defaultValue: "Discount (<{{threshold}})",
    threshold: formatPercent(1, locale),
  });
}

/** A confirmation shows the signed reduction, using the server's saved precision. */
export function reviewDiscountLabel(
  saving: Saving,
  t: Translator,
  locale: Locale,
) {
  if (saving.percent_off === 0 && BigInt(saving.amount_off_minor) > 0n)
    return smallDiscountLabel(t, locale);
  return t("ui:price.reviewDiscount", {
    defaultValue: "Discount (−{{percent}})",
    percent: formatPercent(saving.percent_off, locale),
  });
}

type PriceLineSource = {
  currency: string;
  lines: readonly PriceLine[];
  evaluator?: string | undefined;
  subtotal_minor?: string;
  discount?: { code: string; amount_minor: string } | undefined;
  sale?: Saving | undefined;
  price_adjustment?: Saving | undefined;
  account_price?: { version: string } | undefined;
};

export type PriceLineDisplay =
  string | { text: string; original: string; originalLabel: string };

/** Format the snapshot's generated rows, keeping user-entered quote and catalog labels verbatim. */
export function priceLineLabels(
  source: PriceLineSource,
  t: Translator,
  locale: Locale,
  options: {
    hasSurcharges?: boolean;
    fixedShop?: boolean;
    quoteLinesAuthored?: boolean | undefined;
  } = {},
) {
  const last = source.lines.at(-1);
  const coupon = source.discount;
  const saving = source.price_adjustment ?? source.sale;
  // Both pricing engines append the winning reduction after all authored rows.
  const couponRow =
    !!coupon &&
    last?.key === "coupon" &&
    last.label === `Coupon ${coupon.code}` &&
    last.amount_minor === `-${coupon.amount_minor}`;
  const saleRow =
    !!saving &&
    last?.key === "discount" &&
    last.amount_minor === `-${saving.amount_off_minor}`;
  const scopeOnly = source.lines.length === (couponRow || saleRow ? 2 : 1);
  return (line: PriceLine): PriceLineDisplay => {
    if (line === last && couponRow)
      return t("ui:price.lineCoupon", {
        defaultValue: "Coupon {{code}}",
        code: locale === "ar" ? `\u2066${coupon.code}\u2069` : coupon.code,
      });
    if (line === last && saleRow)
      return discountLineLabel(line, saving.percent_off, t, locale);
    if (
      line === source.lines[0] &&
      scopeOnly &&
      !options.quoteLinesAuthored &&
      line.amount_minor === source.subtotal_minor &&
      line.key === "scope" &&
      line.label === "Quoted scope"
    ) {
      const text = t("ui:price.lineScope", { defaultValue: "Quoted scope" });
      // A historical API client could submit exactly the lone default row.
      // Only the current editor knows whether line items were actually supplied.
      if (options.quoteLinesAuthored === undefined && text !== line.label)
        return {
          text,
          original: line.label,
          originalLabel: t("ui:price.originalWording", {
            defaultValue: "Original wording",
          }),
        };
      return text;
    }
    if (source.evaluator === "pricing-v1") {
      if (line.key === "base" && line.label === "Base price")
        return t("ui:price.lineBase", { defaultValue: "Base price" });
      if (line.key === "bounds" && line.label === "Configured price bounds")
        return t("ui:price.lineBounds", {
          defaultValue: "Configured price bounds",
        });
      // This key is reserved only on plans with configured surcharges.
      if (
        options.hasSurcharges &&
        line.key === "minimum_base" &&
        line.label === "Minimum base estimate"
      )
        return t("ui:price.lineMinimumBase", {
          defaultValue: "Minimum base estimate",
        });
    }
    if (
      source.account_price?.version === "account_commission_v1" ||
      source.evaluator === "fixed_account_price"
    ) {
      if (line.key === "account_base" && line.label === "Account base price")
        return t("ui:price.lineAccountBase", {
          defaultValue: "Account base price",
        });
      if (
        line.key === "account_buyer_commission" &&
        line.label === "Buyer commission (5%)"
      )
        return t("ui:price.lineBuyerCommission", {
          defaultValue: "Buyer commission ({{percent}})",
          percent: percentLabel(5, locale),
        });
    }
    // Supplier item labels are authored product titles. Only fixed-shop rows
    // have the canonical quantity × currency unit-price format.
    if (options.fixedShop && line.key === "item") {
      const [, quantity, currency, whole, fraction] =
        /^(\d+) × ([A-Z]{3}) (\d+)\.(\d{2})$/.exec(line.label) ?? [];
      if (quantity && currency === source.currency && whole && fraction) {
        const { formatMoney, formatNumber } = createFormatters(locale);
        return `${formatNumber(BigInt(quantity))} × ${formatMoney(whole + fraction, currency)}`;
      }
    }
    return line.label;
  };
}
