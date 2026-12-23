import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useEffect, useRef, type ReactNode } from "react";
import { formatWinRate, isWinRateField } from "../catalog/win-rate";
import {
  matches,
  optionsFor,
  stageIndex,
  type Answers,
  type Configuration,
  type Service,
} from "../catalog/model";
import { CurrencyAmount } from "../ui/price";
import { Disclosure } from "../ui/primitives/disclosure";
import { wherePairFor } from "../catalog/where-you-play";
import { useOnScreenKeyboard } from "./on-screen-keyboard";
import "./selection-summary.css";
export function selectedLabel(
  value: Answers[string] | undefined,
  options: { key: string; label: string }[],
  t: Translator = createTranslator("en"),
  locale: Locale = "en",
) {
  if (
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  )
    return t("experience:copy.notSelected", { defaultValue: "Not selected" });
  if (typeof value === "boolean")
    return value
      ? t("experience:copy.yes", { defaultValue: "Yes" })
      : t("experience:copy.no", { defaultValue: "No" });
  if (Array.isArray(value))
    return value
      .map((key) => options.find((option) => option.key === key)?.label ?? key)
      .join(", ");
  if (typeof value === "object")
    return value.groups
      .map(
        (group) =>
          `${options.find((option) => option.key === group.category)?.label ?? group.category}: ${createFormatters(locale).formatNumber(Number(group.count))} · ${group.names.join(", ")}`,
      )
      .join("; ");
  if (typeof value === "number")
    return createFormatters(locale).formatNumber(value);
  return options.find((option) => option.key === value)?.label ?? value;
}
export default function SelectionSummary({
  config,
  service,
  values,
  stage,
  fixed,
  editableFields,
  state = "unchecked",
  compact = false,
  price,
  pricingHref,
  retry,
  notice,
  barAction,
  barEstimate,
  barAmount,
  barBlocked,
  barDisabled,
}: {
  config: Configuration;
  service: Service;
  values: Answers;
  stage: string;
  fixed: boolean;
  editableFields?: readonly string[] | undefined;
  compact?: boolean;
  price?: ReactNode;
  /** Where "How pricing works" leads, under the estimate (R-062). */
  pricingHref?: string | undefined;
  retry?: (() => void) | undefined;
  /** Above the card's Continue; at the card's end where the bar has it. */
  notice?: ReactNode;
  /** Phones: the step's submit inside the bottom bar (04 §5.2, §7.5). */
  barAction?: string | undefined;
  /** Phones: the bar's estimate text, which opens the details sheet. */
  barEstimate?: string | undefined;
  /** The bar's amount: the API figure, never animated (H-BT03-2). */
  barAmount?: { currency: string; minor: string } | undefined;
  /** D1: the id of the reason Continue cannot advance yet, if any. */
  barBlocked?: string | undefined;
  /** A chosen image is still being checked: Continue can't submit yet. */
  barDisabled?: boolean | undefined;
  state?:
    | "unchecked"
    | "checking"
    | "estimated"
    | "manual"
    | "valid"
    | "changed"
    | "invalid"
    | "unavailable"
    | "error";
}) {
  const { t, locale, formatNumber } = useI18n("experience");
  // The bar steps aside while the on-screen keyboard is open (§7.5).
  const keyboard = useOnScreenKeyboard();
  // A new step starts with the card at its top, estimate first (R-061).
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    if (card.current) card.current.scrollTop = 0;
  }, [stage]);
  const fields = service.fields.filter(
    (field) =>
      (!fixed || editableFields?.includes(field.key)) &&
      stageIndex(field.stage) <= stageIndex(stage) &&
      matches(field.visible_when, values, service.fields),
  );
  const chosen = fields.filter((field) => {
    const value = values[field.key];
    return (
      value !== undefined &&
      value !== "" &&
      (!Array.isArray(value) || value.length > 0)
    );
  }).length;
  // Free text, attachments and personal order information stay in their inputs.
  const summary = fields.filter(
    (field) =>
      !fixed &&
      [
        "rank",
        "select",
        "radio",
        "multiselect",
        "boolean",
        "integer",
        "decimal",
        "win_rate",
      ].includes(field.type) &&
      field.stage === "estimate",
  );
  // The card names answers as the form asks them (reviewers' round-4
  // notes): the climb in the ladder's words, and one "Where you play" row.
  const climb = service.rules.find((rule) => rule.kind === "progression");
  const labels = new Map(
    climb
      ? [
          [
            climb.from,
            t("selectionSummary.currentRank", {
              defaultValue: "Current rank",
            }),
          ],
          [
            climb.to,
            t("selectionSummary.goalRank", { defaultValue: "Goal rank" }),
          ],
          [
            climb.from_units,
            t("selectionSummary.currentStars", {
              defaultValue: "Current stars",
            }),
          ],
          [
            climb.to_units,
            t("selectionSummary.goalStars", { defaultValue: "Goal stars" }),
          ],
        ]
      : [],
  );
  const where = fixed ? undefined : wherePairFor(service, config);
  if (where)
    labels.set(
      where.child.key,
      t("selectionSummary.whereYouPlay", { defaultValue: "Where you play" }),
    );
  const whereText = (() => {
    if (!where) return "";
    const chosenServer = values[where.child.key];
    const server = selectedLabel(
      chosenServer,
      optionsFor(where.child, config),
      t,
      locale,
    );
    const region = values[where.parent.key];
    const regionLabel =
      typeof region === "string" && region !== where.other?.key
        ? optionsFor(where.parent, config).find((o) => o.key === region)?.label
        : undefined;
    const serverChosen =
      chosenServer !== undefined &&
      chosenServer !== "" &&
      (!Array.isArray(chosenServer) || chosenServer.length > 0);
    return regionLabel && serverChosen
      ? t("selectionSummary.serverInRegion", {
          defaultValue: "{{server}} ({{region}})",
          server,
          region: regionLabel,
        })
      : server;
  })();
  const answered = (
    <>
      {fields.length > 0 && (
        <>
          <p>
            {fixed
              ? t("experience:selectionSummary.detailsCount", {
                  defaultValue: "{{chosen}} of {{total}} details added",
                  chosen: formatNumber(chosen),
                  total: formatNumber(fields.length),
                })
              : t("experience:selectionSummary.answeredCount", {
                  defaultValue: "{{chosen}} of {{total}} answered",
                  chosen: formatNumber(chosen),
                  total: formatNumber(fields.length),
                })}
          </p>
          <progress
            className="selection-progress"
            aria-label={
              fixed
                ? t("experience:copy.detailsAdded", {
                    defaultValue: "Details added",
                  })
                : t("experience:copy.fieldsAnswered", {
                    defaultValue: "Fields answered",
                  })
            }
            value={chosen}
            max={fields.length}
          />
        </>
      )}
      {summary.length > 0 && (
        <dl>
          {summary
            .filter((field) => field.key !== where?.parent.key)
            .map((field) => (
              <div key={field.key}>
                <dt>{labels.get(field.key) ?? field.label}</dt>
                <dd>
                  {field.key === where?.child.key
                    ? whereText
                    : isWinRateField(field) &&
                        typeof values[field.key] === "string"
                      ? formatWinRate(values[field.key] as string, t, locale)
                      : selectedLabel(
                          values[field.key],
                          optionsFor(field, config),
                          t,
                          locale,
                        )}
                  {!isWinRateField(field) &&
                  field.unit &&
                  values[field.key] !== undefined
                    ? ` ${field.unit}`
                    : ""}
                </dd>
              </div>
            ))}
        </dl>
      )}
    </>
  );
  // R-061: in the live card the status is one short line in a fixed slot,
  // so changing state never moves the rows around it.
  const status =
    state === "unavailable"
      ? t("selectionSummary.status.unavailable", {
          defaultValue: "Not available to order right now.",
        })
      : state === "checking"
        ? t("selectionSummary.status.checking", {
            defaultValue: "Checking your selections…",
          })
        : state === "error"
          ? t("selectionSummary.status.error", {
              defaultValue: "Couldn’t check. Try again.",
            })
          : state === "invalid"
            ? t("experience:copy.someSelectionsNeedAttention", {
                defaultValue: "Some selections need attention.",
              })
            : state === "changed"
              ? t("selectionSummary.status.changed", {
                  defaultValue: "Selections changed. Check again.",
                })
              : state === "manual"
                ? t("selectionSummary.status.manual", {
                    defaultValue: "Needs a manual price review.",
                  })
                : state === "valid"
                  ? t("selectionSummary.status.valid", {
                      defaultValue: "Checked. Review the terms to submit.",
                    })
                  : "";
  const choices = (
    <>
      {answered}
      <p className="selection-guidance">
        {state === "unavailable"
          ? t(
              "experience:copy.thisOfferingIsUnavailableYouCanReviewTheOptionsButCannotRequestAnOrder",
              {
                defaultValue:
                  "This isn’t available to order right now. You can still look through the choices.",
              },
            )
          : state === "checking"
            ? t("experience:copy.checkingYourCurrentSelections", {
                defaultValue: "Checking your current selections…",
              })
            : state === "error"
              ? t(
                  "experience:copy.weCouldnTFinishCheckingTryAgainBeforeContinuing",
                  {
                    defaultValue:
                      "We couldn't finish checking. Try again before continuing.",
                  },
                )
              : state === "invalid"
                ? t("experience:copy.someSelectionsNeedAttention", {
                    defaultValue: "Some selections need attention.",
                  })
                : state === "changed"
                  ? t(
                      "experience:copy.selectionsChangedCheckAgainForAnUpdatedResult",
                      {
                        defaultValue:
                          "Selections changed. Check again for an updated result.",
                      },
                    )
                  : state === "manual"
                    ? t(
                        "experience:copy.theseSelectionsNeedAManualPriceReviewContinueToRequestAQuoteFromOurTeam",
                        {
                          defaultValue:
                            "These selections need a manual price review. Continue to request a quote from our team.",
                        },
                      )
                    : state === "estimated"
                      ? fixed
                        ? t(
                            "experience:copy.yourProvisionalPackageDiscountIsShownHereEligibilityIsCheckedAgainAtCheckout",
                            {
                              defaultValue:
                                "This package discount is provisional. Eligibility is checked again at checkout.",
                            },
                          )
                        : t(
                            "experience:copy.yourProvisionalEstimateIsShownHereOurTeamConfirmsTheFinalQuoteBeforeYouPay",
                            {
                              defaultValue:
                                "Your provisional estimate is shown here. Our team confirms the final quote before you pay.",
                            },
                          )
                      : state === "valid"
                        ? t(
                            "experience:copy.selectionsCheckedReviewAndConsentBelowToSubmit",
                            {
                              defaultValue:
                                "Selections checked. Review and accept the terms below to submit.",
                            },
                          )
                        : fixed
                          ? t("experience:copy.addYourDetailsThenContinue", {
                              defaultValue: "Add your details, then continue.",
                            })
                          : t("experience:copy.chooseYourGoalToSeeAnEstimate", {
                              defaultValue:
                                "Choose your goal to see an estimate.",
                            })}
      </p>
    </>
  );
  // R-061, R-062: one summary card (sticky beside the form from 1200 px,
  // in the flow below that) and, below 1200 px, one 64 px bar with the
  // estimate and the step's Continue. No "Price & selections" sheet.
  const continueButton = (className: string) =>
    barAction ? (
      <button
        className={`btn ${className}`}
        data-variant="primary"
        type="submit"
        disabled={barDisabled}
        aria-disabled={barBlocked ? true : undefined}
        aria-describedby={barBlocked}
      >
        {barAction}
      </button>
    ) : null;
  return (
    <>
      <aside
        ref={card}
        className={`selection-summary${compact ? " selection-summary-live" : ""}`}
        aria-label={t("selectionSummary.selectionSummary", {
          defaultValue: "Selection summary",
        })}
        data-money-card
      >
        {/* No uppercase kicker (DESIGN §13.2); one plain heading. */}
        <h2>
          {fixed
            ? t("experience:copy.yourPackage", { defaultValue: "Your package" })
            : t("experience:copy.yourBoost", { defaultValue: "Your boost" })}
        </h2>
        {price}
        {compact && pricingHref && (
          <p className="selection-pricing-link">
            <a href={pricingHref}>
              {t("catalog:public.howPricingWorks", {
                defaultValue: "How pricing works",
              })}
            </a>
          </p>
        )}
        {!compact && choices}
        {compact && (
          <>
            {/* R-061: estimate, then the step's action, then its status;
                the answers sit in a closed list below, so the card fits
                the screen and never scrolls the price away. */}
            {notice && <div className="selection-notice">{notice}</div>}
            {(barAction || retry) && (
              <div className="selection-summary-actions">
                {continueButton("selection-card-continue")}
                {retry && (
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={retry}
                  >
                    {t("selectionSummary.tryAgain", {
                      defaultValue: "Try again",
                    })}
                  </button>
                )}
              </div>
            )}
            <p className="selection-status" aria-hidden={!status || undefined}>
              {status}
            </p>
            {fields.length > 0 && (
              <Disclosure
                className="selection-answers"
                summary={t("selectionSummary.yourSelectionsCount", {
                  defaultValue: "Your selections · {{chosen}} of {{total}}",
                  chosen: formatNumber(chosen),
                  total: formatNumber(fields.length),
                })}
              >
                {answered}
              </Disclosure>
            )}
          </>
        )}
      </aside>
      {compact && barEstimate && (
        <div
          className="selection-bar"
          data-keyboard-open={keyboard || undefined}
          data-money-card
        >
          {/* The card's live region speaks the estimate; the bar repeats it
              for sight only. Two rows, so it keeps one height through
              "No estimate yet", "Updating…" and a figure (R-045). */}
          <p className="selection-bar-estimate" aria-hidden="true">
            <span className="selection-bar-label">
              {t("experience:selectionSummary.estimate", {
                defaultValue: "Estimate",
              })}{" "}
              <span className="selection-bar-label-more">
                {t("selectionSummary.staffConfirm", {
                  defaultValue: "· staff confirm",
                })}
              </span>
            </span>
            <span
              className="selection-bar-figure"
              data-money-slot
              data-updating={
                // The form passes this message while a price is worked out.
                barEstimate ===
                  t("experience:selectionSummary.updating", {
                    defaultValue: "Updating…",
                  }) || undefined
              }
              data-money={
                barAmount || /\d/.test(barEstimate) ? true : undefined
              }
            >
              {barAmount ? (
                <CurrencyAmount
                  currency={barAmount.currency}
                  amount={barAmount.minor}
                />
              ) : (
                barEstimate
              )}
            </span>
          </p>
          {continueButton("selection-bar-continue")}
        </div>
      )}
    </>
  );
}
