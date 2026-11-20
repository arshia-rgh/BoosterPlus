import { useI18n } from "../i18n/provider";
import { DiscountedPrice, PriceLines, SettlingAmount } from "../ui/price";
import type { Estimate } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { priceLineLabels } from "../ui/price-line-label";
import { PriceLineText } from "../ui/price-line-text";

// "Money settles" lives with the price unit so a discounted estimate can
// settle too (DESIGN §10.3); these names stay importable from here.
export { minorDisplay, SettlingAmount } from "../ui/price";

export default function PriceEstimate({
  estimate,
  fixed = false,
  hasSurcharges = false,
  state,
  retry,
  compact = false,
  context = "",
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
      <div
        className="configuration-price-status"
        aria-live="polite"
        aria-atomic="true"
      >
        {context && <span className="sr-only">{context} </span>}
        {estimate?.outcome === "estimated" && estimate.sale ? (
          <div className="configuration-price-amount">
            <h3>
              <span>
                {t("priceEstimate.estimate", { defaultValue: "Estimate" })}
              </span>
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
            <span className="price-label-long">
              {t("priceEstimate.estimate", { defaultValue: "Estimate" })}
            </span>
            <span className="price-label-short" aria-hidden="true">
              {t("priceEstimate.estimateStaffConfirm", {
                defaultValue: "Estimate · staff confirm",
              })}
            </span>{" "}
            <SettlingAmount
              currency={estimate.currency}
              minor={estimate.amount_minor}
            />
          </h3>
        ) : estimate?.outcome === "manual_review" ? (
          <p>
            {t("priceEstimate.yourSelectionsNeedAManualPriceReview", {
              defaultValue: "Your selections need a manual price review.",
            })}
          </p>
        ) : (
          <p>
            {state === "unavailable" ? (
              t("priceEstimate.thisOfferingIsCurrentlyUnavailable", {
                defaultValue: "This offering is currently unavailable.",
              })
            ) : state === "checking" ? (
              // 04 §5.2 states: a two-line skeleton holds the figure's place.
              <>
                <span className="sr-only">
                  {t("priceEstimate.updatingYourEstimate", {
                    defaultValue: "Updating your estimate…",
                  })}
                </span>
                <span className="estimate-skeleton" aria-hidden="true">
                  <span />
                  <span />
                </span>
              </>
            ) : state === "invalid" ? (
              t("priceEstimate.checkYourSelectionsToUpdateTheEstimate", {
                defaultValue: "Check your selections to update the estimate.",
              })
            ) : state === "error" ? (
              t("priceEstimate.weCouldnTCalculateAnEstimateYouCan", {
                defaultValue:
                  "We couldn’t calculate an estimate. You can still continue; staff will quote.",
              })
            ) : state === "expired" ? (
              t("priceEstimate.thisEstimateHasExpiredRefreshItFor", {
                defaultValue:
                  "This estimate has expired. Refresh it for the current price.",
              })
            ) : (
              <>
                <span className="price-label-long">
                  {t("priceEstimate.chooseYourGoalAndRequiredPreferencesTo", {
                    defaultValue:
                      "Choose your goal and required preferences to see an estimate.",
                  })}
                </span>
                <span className="price-label-short">
                  {t("priceEstimate.noEstimateYet", {
                    defaultValue: "No estimate yet",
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
              defaultValue: "Staff confirm the final price.",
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
      {!compact && estimate?.outcome === "estimated" && lineLabel && (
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
                  {formatMoney(line.amount_minor, estimate.currency)}
                </li>
              ))}
            </ul>
          )}
          <p>
            {t("priceEstimate.expires", {
              defaultValue: "This estimate expires {{time}}.",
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
                  "Coupon checks do not reserve a use. Personal limits apply when signed in; eligibility is checked again when the order becomes payable.",
              })}
            </p>
          )}
        </Disclosure>
      )}
    </section>
  );
}
