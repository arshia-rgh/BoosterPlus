import {
  CurrencyAmount,
  DiscountedPrice,
  minorDisplay,
  PriceLines,
} from "../ui/price";
import type { Estimate } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { formatDate, localZone } from "../ui/format";

// Money never animates (H-BT03-2): a changed estimate shows the old figure,
// then the same-height "Updating…" row, then the API's new figure.
export { minorDisplay } from "../ui/price";

export default function PriceEstimate({
  estimate,
  fixed = false,
  state,
  retry,
  compact = false,
  context = "",
  waiting = "",
}: {
  estimate?: Estimate | null | undefined;
  fixed?: boolean;
  state?: string;
  message?: string | undefined;
  retry?: (() => void) | undefined;
  compact?: boolean;
  /** Read before the price in the live region ("From X to Y."). */
  context?: string;
  /** What the estimate waits for ("Add your current stars."), PR-3. */
  waiting?: string | undefined;
}) {
  return (
    <section className="configuration-price" aria-label="Price estimate">
      {/* `data-money-slot` (H-BT05-1): the one element the money check
          follows through a figure, "Updating…" and no estimate. */}
      <div
        className="configuration-price-status"
        aria-live="polite"
        aria-atomic="true"
        data-money-slot
        data-updating={state === "checking" || undefined}
      >
        {context && <span className="sr-only">{context} </span>}
        {estimate?.outcome === "estimated" && estimate.sale ? (
          <div className="configuration-price-amount" data-money>
            <h3>
              <span>Estimate</span>
            </h3>
            <DiscountedPrice
              size="summary"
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
            {/* `data-money`: the hook the money check reads (OA-1). */}
            <span className="configuration-price-figure" data-money>
              <CurrencyAmount
                currency={estimate.currency}
                amount={estimate.amount_minor}
              />
            </span>
          </h3>
        ) : estimate?.outcome === "manual_review" ? (
          <p>Your selections need a manual price review.</p>
        ) : state === "checking" ? (
          // R-045: the figure's row keeps its height while the request runs.
          <h3 className="configuration-price-amount" data-updating="true">
            <span className="price-label-long">Estimate</span>
            <span className="price-label-short" aria-hidden="true">
              Estimate
            </span>{" "}
            <span className="configuration-price-figure">Updating…</span>
          </h3>
        ) : (
          <p>
            {state === "unavailable" ? (
              "This isn’t available to order right now."
            ) : state === "invalid" ? (
              "Check your selections to update the estimate."
            ) : state === "error" ? (
              "We couldn’t calculate an estimate. You can still continue, and our team will send a quote."
            ) : state === "expired" ? (
              "This estimate has expired. Refresh it for the current price."
            ) : (
              <>
                <span className="price-label-long">
                  {waiting ||
                    "Choose your goal and required preferences to see an estimate."}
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
          : "Our team confirms the final price."}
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
      {/* R-045: while an update runs, the breakdown's row keeps its place
          (no old lines are shown), so the block keeps one height. */}
      {estimate?.outcome !== "estimated" && state === "checking" && (
        <p
          className="configuration-price-details configuration-price-wait"
          aria-hidden="true"
        >
          Price breakdown
        </p>
      )}
      {/* The breakdown sits with the figure at every width; the phone sheet
          that used to hold it is gone (R-062). */}
      {estimate?.outcome === "estimated" && (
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
                  {line.label}:{" "}
                  {/* R23 (D1): the amount takes the money style. */}
                  <span className="money">
                    {estimate.currency} {minorDisplay(line.amount_minor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p>
            This estimate expires{" "}
            {formatDate(estimate.expires_at, {
              style: "time",
              // Shown only after the browser fetched the estimate.
              timeZone: localZone(),
            })}
            .
          </p>
          {estimate.discount && (
            <p>
              Checking a coupon doesn’t use it. Personal limits apply when
              you’re signed in, and eligibility is checked again before you pay.
            </p>
          )}
        </Disclosure>
      )}
    </section>
  );
}
