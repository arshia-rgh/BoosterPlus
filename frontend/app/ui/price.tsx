import "./price.css";
import "./primitives.css";
import type { ReactNode } from "react";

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

/** Exact minor-unit formatting; never floating point. */
export function minorAmount(value: string): string {
  const amount = BigInt(value),
    negative = amount < 0n,
    absolute = negative ? -amount : amount;
  return `${negative ? "−" : ""}${String(absolute / 100n)}.${String(absolute % 100n).padStart(2, "0")}`;
}
export function money(currency: string, value: string): string {
  // Negative amounts read "−USD 11.25", matching every breakdown.
  return value.startsWith("-")
    ? `−${currency} ${minorAmount(value.slice(1))}`
    : `${currency} ${minorAmount(value)}`;
}
/** Keep the numeric token intact while currency may wrap at enlarged text. */
export function CurrencyAmount({
  currency,
  amount,
}: {
  currency: string;
  amount: string;
}) {
  const negative = amount.startsWith("-");
  return (
    <>
      <span className="ui-money-currency">
        {negative ? "−" : ""}
        {currency}
      </span>{" "}
      <span className="ui-money-number">
        {minorAmount(negative ? amount.slice(1) : amount)}
      </span>
    </>
  );
}
/** A positive saving may be below the server's whole-percent precision. */
export function percentLabel(percent: number): string {
  return percent === 0 ? "<1%" : `${String(percent)}%`;
}
/** Called only for an authoritative positive saving or configured service offer. */
export function offLabel(percent: number): string {
  return `${percentLabel(percent)} off`;
}
export function priceSaving(price: PriceView): PublicDiscount | undefined {
  return price.original_minor &&
    price.discount &&
    BigInt(price.original_minor) > BigInt(price.amount_minor) &&
    BigInt(price.discount.amount_off_minor) > 0n
    ? price.discount
    : undefined;
}
export function endsLabel(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}
/** Variant option text spells out the discount; options can't strike text. */
export function discountOptionLabel(label: string, price: PriceView): string {
  const now = money(price.currency, price.amount_minor);
  const saving = priceSaving(price);
  if (!saving || !price.original_minor) return `${label} · ${now}`;
  return `${label} · ${now} (${offLabel(saving.percent_off)}, was ${money(price.currency, price.original_minor)})`;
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
          <span className="ui-visually-hidden">Discounted price, </span>
        )}
        {prefix}
        <CurrencyAmount currency={price.currency} amount={price.amount_minor} />
      </span>
      {discount && price.original_minor && (
        <>
          <s className="ui-price-was">
            <span className="ui-visually-hidden">Original price </span>
            {money(price.currency, price.original_minor)}
          </s>
          <span className="ui-price-off">{offLabel(discount.percent_off)}</span>
          {showSaving && (
            <span className="ui-price-save">
              You save {money(price.currency, discount.amount_off_minor)}
            </span>
          )}
          {showEnds && discount.ends_at && (
            <span className="ui-price-ends">
              Discount ends {endsLabel(discount.ends_at)}
            </span>
          )}
        </>
      )}
    </span>
  );
}

/** Small "15% off" tag for lists and service cards. */
export function OfferTag({ children }: { children: ReactNode }) {
  return <span className="ui-offer-tag">{children}</span>;
}

export type PriceLine = {
  key: string;
  label: string;
  amount_minor: string;
};

/** Breakdown lines with a final total row; discount lines use the offer tone. */
export function PriceLines({
  currency,
  lines,
  totalLabel,
  total,
  struck,
  percent,
}: {
  currency: string;
  lines: PriceLine[];
  totalLabel: string;
  total: string;
  struck?: string | undefined;
  percent?: number | undefined;
}) {
  const reduced = !!struck && BigInt(struck) > BigInt(total);
  return (
    <dl className="ui-price-lines">
      {lines.map((line) => (
        <div
          key={line.key}
          data-kind={line.key === "discount" ? "discount" : undefined}
        >
          <dt>
            {line.key === "discount" &&
            (line.label === "Discount (0%)" ||
              (percent === 0 && line.label === "Discount")) &&
            BigInt(line.amount_minor) < 0n
              ? "Discount (<1%)"
              : line.label}
          </dt>
          <dd>
            <span className="ui-money">
              {money(currency, line.amount_minor)}
            </span>
          </dd>
        </div>
      ))}
      <div data-kind="total">
        <dt>{totalLabel}</dt>
        <dd>
          {reduced && struck && (
            <s className="ui-money">
              <span className="ui-visually-hidden">Original total </span>
              {money(currency, struck)}
            </s>
          )}
          <span className="ui-money">{money(currency, total)}</span>
          {reduced && percent !== undefined && (
            <span className="ui-price-off">{offLabel(percent)}</span>
          )}
        </dd>
      </div>
    </dl>
  );
}
