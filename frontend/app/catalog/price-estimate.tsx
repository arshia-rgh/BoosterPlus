import {
  DiscountedPrice,
  minorDisplay,
  PriceLines,
  SettlingAmount,
} from "../ui/price";
import type { Estimate } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { formatDate } from "../ui/format";

// "Money settles" lives with the price unit so a discounted estimate can
// settle too (DESIGN §10.3); these names stay importable from here.
export { minorDisplay, SettlingAmount } from "../ui/price";

export default function PriceEstimate({
  estimate,
  fixed = false,
  state,
  retry,
  compact = false,
  context = "",
}: {
  estimate?: Estimate | null | undefined;
  fixed?: boolean;
  state?: string;
  message?: string | undefined;
  retry?: (() => void) | undefined;
  compact?: boolean;
  /** Read before the price in the live region ("From X to Y."). */
  context?: string;
}) {
  return (
    <section className="configuration-price" aria-label="Price estimate">
      <div
        className="configuration-price-status"
        aria-live="polite"
        aria-atomic="true"
      >
        {context && <span className="sr-only">{context} </span>}
        {estimate?.outcome === "estimated" && estimate.sale ? (
          <div className="configuration-price-amount">
            <h3>
              <span>Estimate</span>
            </h3>
            <DiscountedPrice
              size="summary"
              settle
              updating={state === "checking"}
              price={{
                currency: estimate.currency,
                amount_minor: estimate.amount_minor,
                original_minor: estimate.original_minor,
                discount: estimate.sale,
              }}
            />
          </div>
        ) : estimate?.outcome === "estimated" ? (
          <h3 className="configuration-price-amount">
            {/* Phones' bottom bar shows the short label; the note it stands
                for is in the details sheet (configurator.css). */}
            <span className="price-label-long">Estimate</span>
            <span className="price-label-short" aria-hidden="true">
              Estimate · staff confirm
            </span>{" "}
            <SettlingAmount
              currency={estimate.currency}
              minor={estimate.amount_minor}
            />
          </h3>
        ) : estimate?.outcome === "manual_review" ? (
          <p>Your selections need a manual price review.</p>
        ) : (
          <p>
            {state === "unavailable" ? (
              "This offering is currently unavailable."
            ) : state === "checking" ? (
              // 04 §5.2 states: a two-line skeleton holds the figure's place.
              <>
                <span className="sr-only">Updating your estimate…</span>
                <span className="estimate-skeleton" aria-hidden="true">
                  <span />
                  <span />
                </span>
              </>
            ) : state === "invalid" ? (
              "Check your selections to update the estimate."
            ) : state === "error" ? (
              "We couldn’t calculate an estimate. You can still continue; staff will quote."
            ) : state === "expired" ? (
              "This estimate has expired. Refresh it for the current price."
            ) : (
              <>
                <span className="price-label-long">
                  Choose your goal and required preferences to see an estimate.
                </span>
                <span className="price-label-short">No estimate yet</span>
              </>
            )}
          </p>
        )}
      </div>
      <p className="configuration-price-note">
        {fixed
          ? "Package discount is provisional until checkout."
          : "Staff confirm the final price."}
        {!fixed &&
          estimate?.sale &&
          " Request your quote while this discount runs and we keep it on any quote we send within 30 days."}
      </p>
      {!compact && retry && ["error", "expired"].includes(state ?? "") && (
        <button
          type="button"
          className="button secondary compact"
          onClick={retry}
        >
          Try again
        </button>
      )}
      {!compact && estimate?.outcome === "estimated" && (
        <Disclosure
          className="configuration-price-details"
          summary="Price breakdown"
        >
          {estimate.sale && estimate.original_minor ? (
            <PriceLines
              currency={estimate.currency}
              lines={[
                ...estimate.lines.filter((line) => line.key !== "discount"),
                {
                  key: "subtotal",
                  label: "Subtotal",
                  amount_minor: estimate.original_minor,
                },
                ...estimate.lines.filter((line) => line.key === "discount"),
              ]}
              totalLabel="Estimated price"
              total={estimate.amount_minor}
              percent={estimate.sale.percent_off}
            />
          ) : (
            <ul>
              {estimate.lines.map((line) => (
                <li key={line.key}>
                  {line.label}: {estimate.currency}{" "}
                  {minorDisplay(line.amount_minor)}
                </li>
              ))}
            </ul>
          )}
          <p>
            This estimate expires{" "}
            {formatDate(estimate.expires_at, {
              style: "time",
              // Shown only after the browser fetched the estimate.
              timeZone: Intl.DateTimeFormat("en-US").resolvedOptions().timeZone,
            })}
            .
          </p>
          {estimate.discount && (
            <p>
              Coupon checks do not reserve a use. Personal limits apply when
              signed in; eligibility is checked again when the order becomes
              payable.
            </p>
          )}
        </Disclosure>
      )}
    </section>
  );
}
