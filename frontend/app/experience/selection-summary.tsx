import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { formatWinRate, isWinRateField } from "../catalog/win-rate";
import {
  matches,
  optionsFor,
  stageIndex,
  type Answers,
  type Configuration,
  type Service,
} from "../catalog/model";
import { Icon } from "../ui/icon";
import { Dialog } from "../ui/primitives/dialog";
import { SettlingAmount } from "../catalog/price-estimate";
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
  priceDetails,
  retry,
  barAction,
  barEstimate,
  barAmount,
}: {
  config: Configuration;
  service: Service;
  values: Answers;
  stage: string;
  fixed: boolean;
  editableFields?: readonly string[] | undefined;
  compact?: boolean;
  price?: ReactNode;
  priceDetails?: ReactNode;
  retry?: (() => void) | undefined;
  /** Phones: the step's submit inside the bottom bar (04 §5.2, §7.5). */
  barAction?: string | undefined;
  /** Phones: the bar's estimate text, which opens the details sheet. */
  barEstimate?: string | undefined;
  /** The bar's amount, which settles when it changes (DESIGN §10.3). */
  barAmount?: { currency: string; minor: string } | undefined;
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // The sheet exists only in the compact bar; leaving it closes the sheet.
  if (!compact && detailsOpen) setDetailsOpen(false);
  const detailsTitle = useId();
  const summaryElement = useRef<HTMLElement>(null);
  const [stickyFits, setStickyFits] = useState(false);
  // The phone bar steps aside while the on-screen keyboard is open (§7.5).
  const keyboard = useOnScreenKeyboard();
  useEffect(() => {
    if (!compact) return;
    const node = summaryElement.current;
    if (!node) return;
    function measure() {
      if (!node) return;
      const height = window.visualViewport?.height ?? window.innerHeight;
      setStickyFits(node.getBoundingClientRect().height <= height * 0.4);
    }
    measure();
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [compact]);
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
  const choices = (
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
          {summary.map((field) => (
            <div key={field.key}>
              <dt>{field.label}</dt>
              <dd>
                {isWinRateField(field) && typeof values[field.key] === "string"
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
      <p className="selection-guidance">
        {state === "unavailable"
          ? t(
              "experience:copy.thisOfferingIsUnavailableYouCanReviewTheOptionsButCannotRequestAnOrder",
              {
                defaultValue:
                  "This offering is unavailable. You can review the options, but cannot request an order.",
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
                                "Your provisional package discount is shown here. Eligibility is checked again at checkout.",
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
                                "Selections checked. Review and consent below to submit.",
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
  return (
    <aside
      ref={summaryElement}
      data-sticky-fits={stickyFits}
      data-keyboard-open={(compact && keyboard) || undefined}
      className={`selection-summary${compact ? " selection-summary-live" : ""}`}
      aria-label={t("selectionSummary.selectionSummary", {
        defaultValue: "Selection summary",
      })}
    >
      {/* No uppercase kicker (DESIGN §13.2); one plain heading. */}
      <h2>
        {fixed
          ? t("experience:copy.yourPackage", { defaultValue: "Your package" })
          : t("experience:copy.yourBoost", { defaultValue: "Your boost" })}
      </h2>
      {price}
      {compact ? (
        <>
          {barEstimate && (
            // 04 §5.2 "390": tapping the estimate opens the summary sheet.
            <button
              className="selection-bar-estimate"
              type="button"
              aria-haspopup="dialog"
              onClick={(event) => {
                event.currentTarget.focus();
                setDetailsOpen(true);
              }}
            >
              {(barAmount || /\d/.test(barEstimate)) && (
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
              )}
              <span
                className="selection-bar-figure"
                data-money={barAmount || /\d/.test(barEstimate) || undefined}
              >
                {barAmount ? (
                  <SettlingAmount
                    currency={barAmount.currency}
                    minor={barAmount.minor}
                  />
                ) : (
                  barEstimate
                )}
              </span>
              <Icon name="caret-down" size="sm" />
            </button>
          )}
          <div className="selection-summary-actions">
            {barAction && (
              <button
                className="btn selection-bar-continue"
                data-variant="primary"
                type="submit"
              >
                {barAction}
              </button>
            )}
            <button
              className="button secondary compact"
              type="button"
              aria-haspopup="dialog"
              onClick={(event) => {
                event.currentTarget.focus();
                setDetailsOpen(true);
              }}
            >
              {t("selectionSummary.priceSelections", {
                defaultValue: "Price & selections",
              })}
            </button>
            {retry && (
              <button
                className="button secondary compact"
                type="button"
                onClick={retry}
              >
                {t("selectionSummary.tryAgain", { defaultValue: "Try again" })}
              </button>
            )}
          </div>
          <Dialog
            ref={dialog}
            open={detailsOpen}
            returnFocus
            onClose={() => {
              setDetailsOpen(false);
            }}
            className="selection-details-dialog"
            aria-labelledby={detailsTitle}
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const controls = Array.from(
                event.currentTarget.querySelectorAll<HTMLElement>(
                  "button:not(:disabled), summary, a[href], [tabindex='0']",
                ),
              ).filter((element) => element.getClientRects().length > 0);
              const first = controls[0],
                last = controls.at(-1);
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }}
          >
            <div className="selection-details-heading">
              <h2 id={detailsTitle}>
                {t("selectionSummary.priceSelections", {
                  defaultValue: "Price & selections",
                })}
              </h2>
              <button
                className="button secondary compact"
                type="button"
                onClick={() => dialog.current?.close()}
              >
                {t("selectionSummary.closeDetails", {
                  defaultValue: "Close details",
                })}
              </button>
            </div>
            {priceDetails}
            {choices}
          </Dialog>
        </>
      ) : (
        choices
      )}
    </aside>
  );
}
