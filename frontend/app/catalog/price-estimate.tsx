import { useI18n } from "../i18n/provider";
import { CurrencyAmount, DiscountedPrice, PriceLines } from "../ui/price";
import type { Estimate } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { priceLineLabels } from "../ui/price-line-label";
import { PriceLineText } from "../ui/price-line-text";

// Money never animates (H-BT03-2): a changed estimate shows the old figure,
// then the same-height "Updating…" row, then the API's new figure.
export { minorDisplay } from "../ui/price";

export default function PriceEstimate({
  estimate,
  fixed = false,
  hasSurcharges = false,
  state,
  retry,
  compact = false,
  context = "",
  waiting = "",
}: {
  estimate?: Estimate | null | undefined;
  fixed?: boolean;
  hasSurcharges?: boolean;
  state?: string;
  message?: string | undefined;
  retry?: (() => void) | undefined;
  compact?: boolean;
  /** Read before the price in the live region ("From X to Y."). */
  context?: string;
  /** What the estimate waits for ("Add your current stars."), PR-3. */
  waiting?: string | undefined;
}) {
  const { t, locale, formatMoney, formatDate } = useI18n("catalog");
  const lineLabel =
    estimate && priceLineLabels(estimate, t, locale, { hasSurcharges });
  return (
    <section
      className="configuration-price"
      aria-label={t("priceEstimate.priceEstimate", {
        defaultValue: "Price estimate",
      })}
    >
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
              <span>
                {t("priceEstimate.estimate", { defaultValue: "Estimate" })}
              </span>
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
            <span className="price-label-long">
              {t("priceEstimate.estimate", { defaultValue: "Estimate" })}
            </span>
            <span className="price-label-short" aria-hidden="true">
              {t("priceEstimate.estimateStaffConfirm", {
                defaultValue: "Estimate · staff confirm",
              })}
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
          <p>
            {t("priceEstimate.yourSelectionsNeedAManualPriceReview", {
              defaultValue: "Your selections need a manual price review.",
            })}
          </p>
        ) : state === "checking" ? (
          // R-045: the figure's row keeps its height while the request runs.
          <h3 className="configuration-price-amount" data-updating="true">
            <span className="price-label-long">
              {t("priceEstimate.estimate", { defaultValue: "Estimate" })}
            </span>
            <span className="price-label-short" aria-hidden="true">
              {t("priceEstimate.estimate", { defaultValue: "Estimate" })}
            </span>{" "}
            <span className="configuration-price-figure">
              {t("priceEstimate.updating", { defaultValue: "Updating…" })}
            </span>
          </h3>
        ) : (
          <p>
            {state === "unavailable" ? (
              t("priceEstimate.thisOfferingIsCurrentlyUnavailable", {
                defaultValue: "This isn’t available to order right now.",
              })
            ) : state === "invalid" ? (
              t("priceEstimate.checkYourSelectionsToUpdateTheEstimate", {
                defaultValue: "Check your selections to update the estimate.",
              })
            ) : state === "error" ? (
              t("priceEstimate.weCouldnTCalculateAnEstimateYouCan", {
                defaultValue:
                  "We couldn’t calculate an estimate. You can still continue, and our team will send a quote.",
              })
            ) : state === "expired" ? (
              t("priceEstimate.thisEstimateHasExpiredRefreshItFor", {
                defaultValue:
                  "This estimate has expired. Refresh it for the current price.",
              })
            ) : (
              <>
                <span className="price-label-long">
                  {waiting ||
                    t("priceEstimate.chooseYourGoalAndRequiredPreferencesTo", {
                      defaultValue:
                        "Choose your goal and required preferences to see an estimate.",
                    })}
                </span>
              </>
            )}
          </p>
        )}
      </div>
      <p className="configuration-price-note">
        {fixed
          ? t("priceEstimate.packageDiscountIsProvisionalUntilCheckout", {
              defaultValue: "Package discount is provisional until checkout.",
            })
          : t("priceEstimate.staffConfirmTheFinalPrice", {
              defaultValue: "Our team confirms the final price.",
            })}
        {!fixed && estimate?.sale && (
          <>
            {" "}
            {t("priceEstimate.discountQuoteWindow", {
              defaultValue:
                "Request your quote while this discount runs and we keep it on any quote we send within 30 days.",
            })}
          </>
        )}
      </p>
      {!compact && retry && ["error", "expired"].includes(state ?? "") && (
        <button
          type="button"
          className="button secondary compact"
          onClick={retry}
        >
          {t("priceEstimate.tryAgain", { defaultValue: "Try again" })}
        </button>
      )}
      {/* R-045: while an update runs, the breakdown's row keeps its place
          (no old lines are shown), so the block keeps one height. */}
      {estimate?.outcome !== "estimated" && state === "checking" && (
        <p
          className="configuration-price-details configuration-price-wait"
          aria-hidden="true"
        >
          {t("priceEstimate.priceBreakdown", {
            defaultValue: "Price breakdown",
          })}
        </p>
      )}
      {/* The breakdown sits with the figure at every width; the phone sheet
          that used to hold it is gone (R-062). */}
      {estimate?.outcome === "estimated" && lineLabel && (
        <Disclosure
          className="configuration-price-details"
          summary={t("priceEstimate.priceBreakdown", {
            defaultValue: "Price breakdown",
          })}
        >
          {estimate.sale && estimate.original_minor ? (
            <PriceLines
              currency={estimate.currency}
              lines={[
                ...estimate.lines.slice(
                  0,
                  estimate.lines.at(-1)?.key === "discount" ? -1 : undefined,
                ),
                {
                  key: "subtotal",
                  label: t("priceEstimate.subtotal", {
                    defaultValue: "Subtotal",
                  }),
                  amount_minor: estimate.original_minor,
                },
                ...estimate.lines
                  .slice(-1)
                  .filter((line) => line.key === "discount"),
              ]}
              lineLabel={lineLabel}
              totalLabel={t("priceEstimate.estimatedPrice", {
                defaultValue: "Estimated price",
              })}
              total={estimate.amount_minor}
              percent={estimate.sale.percent_off}
            />
          ) : (
            <ul>
              {estimate.lines.map((line) => (
                <li key={line.key}>
                  <PriceLineText value={lineLabel(line)} />:{" "}
                  {/* R23 (D1): the amount takes the money style. */}
                  <span className="money">
                    {formatMoney(line.amount_minor, estimate.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p>
            {t("priceEstimate.expires", {
              defaultValue: "This estimate expires {{time}}",
              time: formatDate(estimate.expires_at, {
                hour: "numeric",
                minute: "2-digit",
                // Shown only after the browser fetched the estimate.
                timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              }),
            })}
          </p>
          {estimate.discount && (
            <p>
              {t("priceEstimate.couponChecksDoNotReserveAUse", {
                defaultValue:
                  "Checking a coupon doesn’t use it. Personal limits apply when you’re signed in, and eligibility is checked again before you pay.",
              })}
            </p>
          )}
        </Disclosure>
      )}
    </section>
  );
}
