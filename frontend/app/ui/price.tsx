import "./price.css";
import "./primitives.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { minorAmount, money } from "./money";
import { LocalTime } from "./local-time";

export { minorAmount, money } from "./money";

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
/** Exact minor units as "12.34" (the same rule as `minorAmount`). */
export const minorDisplay = minorAmount;

/** "Money settles" lasts 300 ms (DESIGN §10.3). */
const settleMs = 300;

/** The one reduced-motion mechanism (§10.2 item 4): OS setting or the SSR flag. */
function reducedMotion() {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.motion === "reduce") return true;
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * "Money settles" (DESIGN §6.8, §10.3): when the amount changes, the figure
 * counts to its new value in 300 ms, then rests. Reduced motion shows the
 * new value at once. The moving figure is hidden from assistive technology;
 * the final value is read once from hidden text. Hidden copies of the start
 * and final values hold the width, so the count never shifts the layout.
 */
export function SettlingAmount({
  currency,
  minor,
}: {
  currency: string;
  minor: string;
}) {
  const text = (value: string) => `${currency} ${minorDisplay(value)}`;
  const final = text(minor);
  const [tween, setTween] = useState<{
    target: string;
    start: string;
    shown: string;
  } | null>(null);
  const [settled, setSettled] = useState(minor);
  // The value on screen, so an interrupted count continues from where it is.
  const shown = useRef(BigInt(minor));
  if (settled !== minor) {
    setSettled(minor);
    if (!reducedMotion()) {
      // Start from what is on screen: a running count or the last value.
      const start = tween?.target === settled ? tween.shown : text(settled);
      setTween({ target: minor, start, shown: start });
    }
  }
  useEffect(() => {
    const end = BigInt(minor),
      start = shown.current;
    if (
      start === end ||
      reducedMotion() ||
      typeof requestAnimationFrame !== "function"
    ) {
      shown.current = end;
      return;
    }
    const startText = `${currency} ${minorDisplay(String(start))}`;
    let frame = 0;
    let began: number | undefined;
    const tick = (now: number) => {
      began ??= now;
      const progress = Math.min(1, (now - began) / settleMs);
      const eased = 1 - (1 - progress) ** 3;
      const value =
        progress >= 1
          ? end
          : start + BigInt(Math.round(Number(end - start) * eased));
      shown.current = value;
      // A new state cancels this count and sets its own end (§10.2 item 3).
      setTween(
        progress >= 1
          ? null
          : {
              target: minor,
              start: startText,
              shown: `${currency} ${minorDisplay(String(value))}`,
            },
      );
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [minor, currency]);
  const moving = tween?.target === minor ? tween : null;
  return (
    <span
      className="money-settle"
      data-final={final}
      data-start={moving?.start}
      data-settling={moving ? "true" : undefined}
    >
      <span className="money-settle-figure" aria-hidden="true">
        {moving?.shown ?? final}
      </span>
      <span className="sr-only">{final}</span>
    </span>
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
  settle = false,
}: {
  price: PriceView;
  size?: "card" | "hero" | "summary" | "inline";
  tone?: "champagne";
  prefix?: ReactNode;
  showSaving?: boolean;
  showEnds?: boolean;
  updating?: boolean;
  /** A live figure (an estimate): changes count to the new value (§10.3). */
  settle?: boolean;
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
        {settle ? (
          <SettlingAmount
            currency={price.currency}
            minor={price.amount_minor}
          />
        ) : (
          <CurrencyAmount
            currency={price.currency}
            amount={price.amount_minor}
          />
        )}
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
              Discount ends{" "}
              <LocalTime value={discount.ends_at} style="date-time" />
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
