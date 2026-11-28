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
) {
  if (
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  )
    return "Not selected";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value))
    return value
      .map((key) => options.find((option) => option.key === key)?.label ?? key)
      .join(", ");
  if (typeof value === "object")
    return value.groups
      .map(
        (group) =>
          `${options.find((option) => option.key === group.category)?.label ?? group.category}: ${group.count} · ${group.names.join(", ")}`,
      )
      .join("; ");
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
          [climb.from, "Current rank"],
          [climb.to, "Goal rank"],
          [climb.from_units, "Current stars"],
          [climb.to_units, "Goal stars"],
        ]
      : [],
  );
  const where = fixed ? undefined : wherePairFor(service, config);
  if (where) labels.set(where.child.key, "Where you play");
  const whereText = (() => {
    if (!where) return "";
    const server = selectedLabel(
      values[where.child.key],
      optionsFor(where.child, config),
    );
    const region = values[where.parent.key];
    const regionLabel =
      typeof region === "string" && region !== where.other?.key
        ? optionsFor(where.parent, config).find((o) => o.key === region)?.label
        : undefined;
    return regionLabel && server !== "Not selected"
      ? `${server} (${regionLabel})`
      : server;
  })();
  const answered = (
    <>
      {fields.length > 0 && (
        <>
          <p>
            {fixed
              ? `${String(chosen)} of ${String(fields.length)} details added`
              : `${String(chosen)} of ${String(fields.length)} answered`}
          </p>
          <progress
            className="selection-progress"
            aria-label={fixed ? "Details added" : "Fields answered"}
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
                      ? formatWinRate(values[field.key] as string)
                      : selectedLabel(
                          values[field.key],
                          optionsFor(field, config),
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
      ? "Not available to order right now."
      : state === "checking"
        ? "Checking your selections…"
        : state === "error"
          ? "Couldn’t check. Try again."
          : state === "invalid"
            ? "Some selections need attention."
            : state === "changed"
              ? "Selections changed. Check again."
              : state === "manual"
                ? "Needs a manual price review."
                : state === "valid"
                  ? "Checked. Review the terms to submit."
                  : "";
  const choices = (
    <>
      {answered}
      <p className="selection-guidance">
        {state === "unavailable"
          ? "This isn’t available to order right now. You can still look through the choices."
          : state === "checking"
            ? "Checking your current selections…"
            : state === "error"
              ? "We couldn't finish checking. Try again before continuing."
              : state === "invalid"
                ? "Some selections need attention."
                : state === "changed"
                  ? "Selections changed. Check again for an updated result."
                  : state === "manual"
                    ? "These selections need a manual price review. Continue to request a quote from our team."
                    : state === "estimated"
                      ? fixed
                        ? "This package discount is provisional. Eligibility is checked again at checkout."
                        : "Your provisional estimate is shown here. Our team confirms the final quote before you pay."
                      : state === "valid"
                        ? "Selections checked. Review and accept the terms below to submit."
                        : fixed
                          ? "Add your details, then continue."
                          : "Choose your goal to see an estimate."}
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
        aria-label="Selection summary"
        data-money-card
      >
        {/* No uppercase kicker (DESIGN §13.2); one plain heading. */}
        <h2>{fixed ? "Your package" : "Your boost"}</h2>
        {price}
        {compact && pricingHref && (
          <p className="selection-pricing-link">
            <a href={pricingHref}>How pricing works</a>
          </p>
        )}
        {!compact && choices}
        {compact && (
          <>
            {/* R-061: estimate, then the step's action, then its status;
                the answers sit in a closed list below, so the card fits
                the screen and never scrolls the price away. */}
            {(barAction || retry) && (
              <div className="selection-summary-actions">
                {continueButton("selection-card-continue")}
                {retry && (
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={retry}
                  >
                    Try again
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
                summary={`Your selections · ${String(chosen)} of ${String(fields.length)}`}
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
              Estimate{" "}
              <span className="selection-bar-label-more">· staff confirm</span>
            </span>
            <span
              className="selection-bar-figure"
              data-money-slot
              data-updating={barEstimate === "Updating…" || undefined}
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
