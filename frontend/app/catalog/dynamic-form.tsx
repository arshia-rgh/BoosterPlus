import { goalIssues, goalSummaryValues, goalWaiting } from "./number-climb";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import type { FieldIssue } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import type { Locale } from "../i18n/locale";
import ChoiceInput from "./choice-input";
import { BoostConfigurationFields } from "./boost-preferences";
import PriceEstimate from "./price-estimate";
import {
  climbRecap,
  starCount,
  climbMessageId,
  climbWords,
  NumberStepper,
  rankUnitsMessage,
  climbsBelow,
  type AnswerPatch,
  type FieldPresentation,
} from "./rank-goal-fields";
import { percentLabel, type PriceView } from "../ui/price";
import { useLiveEstimate } from "./live-estimate";
export { minorDisplay } from "./price-estimate";
import { rankUnitsField, rankUnitsError, isRankGoalField } from "./rank-units";
import CosmeticsInput from "./cosmetics-input";
import {
  packageAnswers,
  packageChoiceState,
  packageService,
} from "./package-fields";
import WinRateInput from "./win-rate-input";
import {
  changeLinkedChoice,
  linkedChoiceState,
  restoredAutomaticParents,
} from "./linked-choices";
import { formatWinRate, isWinRateField, parseWinRate } from "./win-rate";
import { selectedLabel } from "../experience/selection-summary";
import { goalLine } from "../fulfillment/order-details-card";
import {
  FieldValidation,
  fieldError,
  fieldIssueMessage,
  useFormValidation,
} from "../ui/form-validation";
import { sessionEventMatches } from "../identity/portal";
import IntakeImage from "../media/intake-image";
import { SwitchedNotice, useShownUser } from "../identity/shown-user";
import { RequestReference } from "../orders/request-recovery";
import SelectionSummary from "../experience/selection-summary";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { Icon } from "../ui/icon";
import {
  clearConfigurationDraft,
  draftSnapshot,
  subscribeDraft,
  restoreConfiguration,
  restoreDraftParents,
  saveConfigurationDraft,
} from "./configuration-draft";
import "./discovery.css";
import SubmitOrder from "../orders/submit";
import WhereYouPlay, { wherePairFor } from "./where-you-play";
import TimezoneInput, {
  isKnownZone,
  isTimezoneField,
  zoneMessage,
} from "./timezone-input";
import { Action, Text } from "./controls";
import { APIError, post } from "../identity/api";
import { ErrorNotice, Issues } from "./controls";
import {
  matches,
  optionsFor,
  stageIndex,
  validationSchema,
  estimateSchema,
  type Estimate,
  visibleAnswers,
  type Answers,
  type Configuration,
  type Condition,
  type Field,
  type Service,
  type Variant,
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import { Button } from "../ui/primitives";

/** A customer's answer in its public wording, never a raw key or file ID. */
function answerText(
  field: Field,
  value: Answers[string] | undefined,
  config: Configuration,
  t: TFunction,
  locale: Locale,
) {
  if (field.type === "attachment") {
    const count = Array.isArray(value) ? value.length : 1;
    return t("dynamicForm.imagesAttached", {
      defaultValue: "{{count}} images attached",
      defaultValue_one: "{{count}} image attached",
      count,
    });
  }
  if (isWinRateField(field) && typeof value === "string")
    return formatWinRate(value, t, locale);
  const text = selectedLabel(value, optionsFor(field, config), t, locale);
  const unit = shownUnit(field);
  // R-065: "1 star", "2 stars" (plural rules), never "1 stars".
  if (unit && /^\d+$/.test(text)) return starCount(Number(text), unit, t);
  return unit ? `${text} ${unit}` : text;
}
/**
 * The unit a field names, or "" when it names none. An authored unit that
 * is only a number ("1" on the sell form's counts) is not a unit, so it
 * never shows as "Hero · 1" (R-081).
 */
export function shownUnit(field: Pick<Field, "unit">) {
  const unit = field.unit.trim();
  return /\p{L}/u.test(unit) ? unit : "";
}
function answerFacts(
  fields: readonly Field[],
  values: Answers,
  config: Configuration,
  service: Service,
  t: TFunction,
  locale: Locale,
) {
  const answered = fields.filter((field) => {
    const value = values[field.key];
    return (
      value !== undefined &&
      value !== "" &&
      (!Array.isArray(value) || value.length > 0)
    );
  });
  // Ranks and their stars read as one climb, as on the order's details card.
  const goal = answered.filter((field) => isRankGoalField(service, field));
  const merged = goal.length > 1;
  return [
    ...(merged
      ? [
          {
            label: t("dynamicForm.goal", { defaultValue: "Goal" }),
            wide: true,
            lead: true,
            // R-065: the recap form "Epic II ★1 → Mythic ★1".
            value:
              climbRecap(service, config, values, t)?.text ??
              goalLine(
                goal.map((field) => ({
                  key: field.key,
                  label: field.label,
                  type: field.type,
                  group: "goal" as const,
                  value: values[field.key] ?? "",
                  display: answerText(
                    field,
                    values[field.key],
                    config,
                    t,
                    locale,
                  ),
                })),
                locale,
              ),
          },
        ]
      : []),
    ...answered
      .filter((field) => !merged || !goal.includes(field))
      .map((field) => ({
        label: field.label,
        value: answerText(field, values[field.key], config, t, locale),
        wide: field.type === "long_text",
      })),
  ];
}

const subscribeHydration = () => () => undefined;
const clientHydrated = () => true;
const serverHydrated = () => false;

export function Input({
  field,
  config,
  value,
  change: changeValue,
  required,
  error: suppliedError,
  rangeError,
  intake,
  choiceState,
  validationName,
  presentation,
}: {
  field: Field;
  config: Configuration;
  value: Answers[string] | undefined;
  change: (value: Answers[string] | undefined) => void;
  required: boolean;
  error: string | undefined;
  rangeError?: string | undefined;
  choiceState?: ReturnType<typeof linkedChoiceState> | undefined;
  validationName?: string;
  /** Rank cards or a stepper inside the custom boost goal (04 §5.2). */
  presentation?: FieldPresentation | undefined;
  intake?:
    | { scope: string; pending: (busy: boolean) => void; onSignIn: () => void }
    | undefined;
}) {
  const { t, locale, formatNumber } = useI18n("catalog");
  const validation = useContext(FieldValidation);
  const name = validationName ?? field.key;
  // A number climb's stepper (card #458) shows its own catalog bounds.
  const range =
    presentation?.kind === "stepper"
      ? (presentation.range ??
        (/^-?\d+$/.test(field.min) && /^-?\d+$/.test(field.max)
          ? `${formatNumber(Number(field.min))}–${formatNumber(Number(field.max))}`
          : undefined))
      : undefined;
  // The Rank Ladder's steppers carry their own name and range (R-054,
  // R-055); the range in the label replaces the hint.
  const named =
    presentation?.kind === "stepper" ? presentation.label : undefined;
  const fieldLabel = named ?? field.label;
  const help = named ? "" : field.help;
  const change = (next: Answers[string] | undefined) => {
    changeValue(next);
    validation?.correct(name);
  };
  const [editing, setEditing] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const error =
    suppliedError ||
    fieldError(validation, name, t, locale) ||
    (!editing ? rangeError : undefined);
  const id = useId(),
    helpId = id + "-help",
    errorId = id + "-error";
  const register = validation?.register;
  const fieldRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (node && register)
        return register({
          name,
          id: id + "-field",
          label: fieldLabel,
        });
    },
    [name, fieldLabel, id, register],
  );
  const description = [
    help || choiceState?.hint ? helpId : "",
    error ? errorId : "",
  ]
    .filter(Boolean)
    .join(" ");
  const label = required
    ? t("dynamicForm.requiredField", {
        defaultValue: "{{field}} (required)",
        field: fieldLabel,
      })
    : fieldLabel;
  // One convention per form (DESIGN §6.3): optional fields are marked;
  // "required" stays in the accessible name without being drawn.
  const labelContent = (
    <>
      {/* A question in another language keeps its own direction. */}
      <bdi>{fieldLabel}</bdi>
      {range ? ` (${range})` : ""}
      {required ? (
        <span className="field-flag" data-flag="required">
          {" "}
          {t("dynamicForm.requiredMarker", { defaultValue: "(required)" })}
        </span>
      ) : (
        <span
          className="field-flag"
          data-flag="optional"
          data-optional-marker={t("dynamicForm.optionalMarker", {
            defaultValue: "(optional)",
          })}
          aria-hidden="true"
        />
      )}
    </>
  );
  const common = {
    id,
    "aria-describedby": description || undefined,
    "aria-invalid": error ? true : undefined,
    disabled: choiceState?.disabled,
  };
  const options = choiceState?.options ?? optionsFor(field, config);
  const scalar = typeof value === "string" ? value : "";
  let control;
  if (field.type === "cosmetics")
    control = (
      <CosmeticsInput
        field={field}
        config={config}
        value={value}
        change={change}
        name={name}
        label={label}
        describedBy={description || undefined}
        invalid={!!error}
      />
    );
  else if (isWinRateField(field))
    control = (
      <WinRateInput
        id={id}
        label={label}
        value={scalar}
        change={change}
        error={error}
        describedBy={field.help ? helpId : undefined}
      />
    );
  else if (
    field.type === "radio" ||
    field.type === "multiselect" ||
    (field.type === "select" && presentation?.kind === "choice-cards")
  )
    control = (
      <ChoiceInput
        cards={presentation?.kind === "choice-cards"}
        field={field}
        options={options}
        value={value}
        change={change}
        id={id}
        label={label}
        describedBy={description || undefined}
        invalid={!!error}
        disabled={choiceState?.disabled}
      />
    );
  else if (field.type === "boolean")
    control = (
      <>
        <label htmlFor={id}>{labelContent}</label>
        <select
          {...common}
          value={typeof value === "boolean" ? String(value) : ""}
          onChange={(e) => {
            change(
              e.target.value === "" ? undefined : e.target.value === "true",
            );
          }}
        >
          <option value="">
            {t("dynamicForm.choose", { defaultValue: "Choose…" })}
          </option>
          <option value="true">
            {t("dynamicForm.yes", { defaultValue: "Yes" })}
          </option>
          <option value="false">
            {t("dynamicForm.no", { defaultValue: "No" })}
          </option>
        </select>
      </>
    );
  else if (field.type === "select" || field.type === "rank")
    control = (
      <>
        <label htmlFor={id}>{labelContent}</label>
        <select
          {...common}
          value={scalar}
          onChange={(e) => {
            change(e.target.value || undefined);
          }}
        >
          <option value="">
            {t("dynamicForm.choose", { defaultValue: "Choose…" })}
          </option>
          {options.map((option) => (
            <option key={option.key} value={option.key} dir="auto">
              {option.label}
            </option>
          ))}
        </select>
      </>
    );
  else if (field.type === "attachment")
    control = (
      <>
        {intake && field.stage === "order" ? (
          <IntakeImage
            scope={intake.scope}
            label={field.label}
            value={Array.isArray(value) ? value[0] : undefined}
            change={(next) => {
              change(next ? [next] : undefined);
            }}
            required={required}
            pending={(busy) => {
              setAttachmentBusy(busy);
              intake.pending(busy);
            }}
            onSignIn={intake.onSignIn}
            describedBy={common["aria-describedby"]}
            invalid={!!error}
          />
        ) : (
          <>
            <p>
              <bdi>{label}</bdi>
            </p>
            <p className="quiet">
              {field.stage === "order"
                ? t("dynamicForm.privateScreenshotUploadIsAvailableInThe", {
                    defaultValue:
                      "Private screenshot upload is available in the customer request form.",
                  })
                : t("dynamicForm.shareOptionalEvidenceInTheOrderSMessages", {
                    defaultValue:
                      "Share optional evidence in the order’s messages after submission.",
                  })}
            </p>
          </>
        )}
      </>
    );
  else if (field.type === "integer" && presentation?.kind === "stepper") {
    const low = Number(field.min),
      high = Number(field.max),
      step = Number(field.step);
    control = (
      <>
        <label htmlFor={id}>
          {labelContent}
          {shownUnit(field) &&
            !fieldLabel
              .toLowerCase()
              .includes(shownUnit(field).toLowerCase()) &&
            ` · ${shownUnit(field)}`}
        </label>
        <NumberStepper
          id={id}
          label={named ? fieldLabel.toLowerCase() : field.label}
          value={scalar}
          min={Number.isFinite(low) ? low : 0}
          max={Number.isFinite(high) && field.max !== "" ? high : 1_000_000}
          step={Number.isInteger(step) && step > 0 ? step : 1}
          change={change}
          disabled={choiceState?.disabled}
          invalid={!!error}
          describedBy={common["aria-describedby"]}
          onFocus={() => {
            setEditing(true);
          }}
          onBlur={() => {
            setEditing(false);
          }}
        />
      </>
    );
  } else if (isTimezoneField(field))
    control = (
      <TimezoneInput
        id={id}
        label={labelContent}
        value={scalar}
        change={change}
        describedBy={common["aria-describedby"]}
        invalid={!!error}
        disabled={choiceState?.disabled}
      />
    );
  else if (field.type === "long_text")
    control = (
      <>
        <label htmlFor={id}>{labelContent}</label>
        <textarea
          {...common}
          value={scalar}
          maxLength={field.max_length}
          onChange={(e) => {
            change(e.target.value);
          }}
        />
      </>
    );
  else
    control = (
      <>
        <label htmlFor={id}>
          {labelContent}
          {shownUnit(field) &&
            !field.label
              .toLowerCase()
              .includes(shownUnit(field).toLowerCase()) &&
            ` · ${shownUnit(field)}`}
        </label>
        <input
          {...common}
          value={scalar}
          onFocus={() => {
            setEditing(true);
          }}
          onBlur={() => {
            setEditing(false);
          }}
          type="text"
          inputMode={
            field.type === "integer"
              ? "numeric"
              : field.type === "decimal"
                ? "decimal"
                : "text"
          }
          maxLength={field.type === "short_text" ? field.max_length : 24}
          onChange={(e) => {
            change(e.target.value);
          }}
        />
      </>
    );
  const fieldContent = (
    <div
      ref={field.type === "cosmetics" ? undefined : fieldRef}
      id={field.type === "cosmetics" ? undefined : id + "-field"}
      className="catalog-input"
    >
      {field.type === "cosmetics" && (
        <div
          ref={fieldRef}
          id={id + "-field"}
          role="group"
          aria-label={t("dynamicForm.fieldFeedback", {
            defaultValue: "{{field}} feedback",
            field: field.label,
          })}
          aria-describedby={error ? errorId : undefined}
          tabIndex={-1}
          hidden={!error}
        >
          {error && (
            <p id={errorId} className="field-error">
              <Icon name="warning-circle" size="sm" />
              <span>{error}</span>
            </p>
          )}
        </div>
      )}
      {control}
      {choiceState?.restriction && (
        <Action
          onClick={() => {
            change(choiceState.restriction?.value);
          }}
        >
          {choiceState.restriction.label}
        </Action>
      )}
      {(help || choiceState?.hint) && (
        <p id={helpId} className="quiet">
          <bdi>{help}</bdi> {choiceState?.hint}
        </p>
      )}
      {error && !isWinRateField(field) && field.type !== "cosmetics" && (
        <p id={errorId} className="field-error">
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
  if (
    field.type === "attachment" &&
    intake &&
    field.stage === "order" &&
    !required
  ) {
    return (
      <Disclosure
        className="configuration-attachment"
        open={attachmentOpen}
        locked={
          attachmentBusy || !!error || (Array.isArray(value) && !!value.length)
        }
        lockedReason={
          attachmentBusy
            ? t("dynamicForm.keptOpenWhileYourFileUploads", {
                defaultValue: "Kept open while your file uploads.",
              })
            : error
              ? t("dynamicForm.keptOpenWhileItShowsAnError", {
                  defaultValue: "Kept open while it shows an error.",
                })
              : t("dynamicForm.keptOpenWhileItShowsYourFile", {
                  defaultValue: "Kept open while it shows your file.",
                })
        }
        onToggle={setAttachmentOpen}
        summary={t("dynamicForm.optionalField", {
          defaultValue: "{{field}} (optional)",
          field: field.label,
        })}
      >
        {fieldContent}
      </Disclosure>
    );
  }
  return fieldContent;
}
/** Best-of copy: codes never combine with automatic discounts. */
/**
 * Two fields side by side with the same catalog help (earliest and latest
 * completion hours) show it once, under the first (04 §5.2).
 */
export function repeatsHelp(fields: readonly Field[], field: Field) {
  const index = fields.findIndex((item) => item.key === field.key);
  const previous = index > 0 ? fields[index - 1] : undefined;
  return !!field.help.trim() && previous?.help.trim() === field.help.trim();
}

export function couponOutcome(
  estimate: Estimate,
  code: string,
  salePercent: number | undefined,
  t?: TFunction,
  locale: Locale = "en",
): string {
  if (estimate.coupon_outcome === "discount_better") {
    const actual = estimate.sale?.percent_off ?? salePercent;
    if (t)
      return actual === undefined
        ? t("dynamicForm.discountBetter", {
            defaultValue:
              "Your discount gives you the same or a lower price, so {{code}} wasn’t used. You can keep the code for another order.",
            code,
          })
        : t("dynamicForm.discountPercentBetter", {
            defaultValue:
              "Your {{percent}} discount gives you the same or a lower price, so {{code}} wasn’t used. You can keep the code for another order.",
            percent: percentLabel(actual, locale),
            code,
          });
    return `Your ${actual === undefined ? "" : `${percentLabel(actual)} `}discount gives you the same or a lower price, so ${code} wasn’t used. You can keep the code for another order.`;
  }
  if (t)
    return salePercent !== undefined
      ? t("dynamicForm.couponBetter", {
          defaultValue:
            "{{code}} gives a better price than the {{percent}} discount, so we used the code.",
          code,
          percent: percentLabel(salePercent, locale),
        })
      : t("dynamicForm.couponApplied", {
          defaultValue: "{{code}} is applied.",
          code,
        });
  return salePercent !== undefined
    ? `${code} gives a better price than the ${percentLabel(salePercent)} discount, so we used the code.`
    : `${code} is applied.`;
}
function ConfigurationForm({
  config,
  service,
  releaseID,
  slug,
  stage = "estimate",
  pack = "",
  variant,
  paused = false,
  previewPath,
  validationPath,
  initialAnswers = {},
  initialAutomaticParents,
  initialCoupon = "",
  onCommit,
  journey,
  intakeScope,
  refreshPackage,
  variantPrice,
  salePercent,
  pricingHref,
  reviewRoute,
  heading,
}: {
  config: Configuration;
  service: Service;
  releaseID: string;
  slug: string;
  stage?: string;
  pack?: string;
  variant?: Variant | undefined;
  paused?: boolean;
  previewPath?: string;
  validationPath?: string;
  initialAnswers?: Answers;
  initialAutomaticParents?: ReadonlySet<string> | undefined;
  initialCoupon?: string;
  onCommit?: (answers: Answers, coupon: string) => Promise<void>;
  intakeScope?: string;
  journey?: { review: () => void; invalidate: () => void; edit: () => void };
  refreshPackage?: () => Promise<void>;
  /** Server price of the selected package variant, with any discount. */
  variantPrice?: PriceView | undefined;
  /** Percent of a running discount, so coupon copy can explain best-of. */
  salePercent?: number | undefined;
  /** Where the summary's "How pricing works" link leads (R-062). */
  pricingHref?: string | undefined;
  /**
   * R-044: the review dialog as `?step=review`. `open` is what the address
   * says; `set` records the dialog opening or closing in it.
   */
  reviewRoute?:
    | { open: boolean; set: (open: boolean) => void; decline: () => void }
    | undefined;
  /** The step's card heading, first in the fields' card (canvas Configurator). */
  heading?: ReactNode;
}) {
  const { t, locale, formatMoney, formatNumber } = useI18n("catalog");
  // Server-rendered controls must not accept input before React can retain it.
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    clientHydrated,
    serverHydrated,
  );
  const reference = useContext(RequestReference);
  const [uploadScope] = useState(
    () => intakeScope || reference || crypto.randomUUID(),
  );
  const [uploads, setUploads] = useState<Record<string, boolean>>({});
  const [uploadEpoch, setUploadEpoch] = useState(0);
  const [raw, setRaw] = useState<Answers>(initialAnswers),
    [issues, setIssues] = useState<FieldIssue[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [valid, setValid] = useState(false),
    [estimate, setEstimate] = useState<Estimate | null>(null),
    [coupon, setCoupon] = useState(initialCoupon);
  const [changed, setChanged] = useState(false);
  // DP1: "Selections changed" means an edit after a check. A prefill (the
  // timezone from the device) or an edit before any check is not one.
  const checked = useRef(false);
  const [couponOpen, setCouponOpen] = useState(!!initialCoupon);
  const simplePackage =
    !!variant && !variant.required_fields.length && !previewPath && !onCommit;
  const customerReview = !previewPath && !onCommit && stage === "order";
  const submitLabel =
    journey && stage === "estimate"
      ? t("dynamicForm.continue", { defaultValue: "Continue" })
      : customerReview
        ? // One label per step (DESIGN §8.4).
          t("dynamicForm.reviewOrder", { defaultValue: "Review order" })
        : t("dynamicForm.checkSelections", {
            defaultValue: "Check selections",
          });
  const continueButton = useRef<HTMLButtonElement>(null);
  // The visible Continue: the form's own, or the summary card's or the bar's
  // for the custom boost (one is shown at a time, R-062).
  const focusContinue = useCallback(() => {
    const own = continueButton.current;
    const others = Array.from(
      form.current?.querySelectorAll<HTMLButtonElement>(
        ".selection-card-continue, .selection-bar-continue",
      ) ?? [],
    );
    const shown = [own, ...others].find(
      (button) => !!button && button.getClientRects().length > 0,
    );
    (shown ?? own ?? others[0])?.focus();
  }, []);
  const [packageRefreshed, setPackageRefreshed] = useState(false);
  useEffect(() => {
    if (packageRefreshed && !busy) focusContinue();
  }, [packageRefreshed, busy, focusContinue]);
  const reviewClosed = useRef(false);

  const [automaticParents, setAutomaticParents] = useState<ReadonlySet<string>>(
    () =>
      initialAutomaticParents ??
      restoredAutomaticParents(service, initialAnswers),
  );
  const [choiceNotice, setChoiceNotice] = useState<LocalizedText>(() =>
    initialAutomaticParents === undefined &&
    restoredAutomaticParents(service, initialAnswers).size
      ? localizedText(
          "catalog:dynamicForm.savedCategoriesMatchYourChoicesAllChoices",
          {
            defaultValue:
              "Your saved categories match these choices. Every option is still shown; use the limit button to narrow the list.",
          },
        )
      : "",
  );
  useEffect(() => {
    const changed = (event: Event) => {
      if (!sessionEventMatches(event, "customer")) return;
      setRaw((old) =>
        Object.fromEntries(
          Object.entries(old).filter(([key]) =>
            service.fields.some(
              (field) => field.key === key && field.stage === "estimate",
            ),
          ),
        ),
      );
      setUploads({});
      setUploadEpoch((v) => v + 1);
      setValid(false);
      // A check still under way answers for the person before; the notice
      // says why it was not sent.
      requestSequence.current += 1;
      setError(null);
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [service.fields]);

  const switched = useShownUser("customer", null);
  const [keepRejectedIssues, setKeepRejectedIssues] = useState(false);
  const [lastStage, setLastStage] = useState(stage);
  if (lastStage !== stage) {
    setLastStage(stage);
    setChanged(false);
    setValid(false);
    if (!journey) setEstimate(null);
    if (!keepRejectedIssues) {
      setIssues([]);
      setError(null);
    }
    setKeepRejectedIssues(false);
  }
  const requestSequence = useRef(0);
  useEffect(
    () => () => {
      requestSequence.current += 1;
    },
    [stage, releaseID, service.key, pack, variant?.key],
  );
  useEffect(() => {
    if (!valid && reviewClosed.current) {
      reviewClosed.current = false;
      focusContinue();
    }
  }, [valid, focusContinue]);
  const form = useRef<HTMLFormElement>(null);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((current) => {
        const next = current.filter((issue) => issue.path !== name);
        return next.length === current.length ? current : next;
      });
    },
    undefined,
    !busy,
  );
  const values = visibleAnswers(
    service,
    variant ? packageAnswers(raw, variant) : raw,
    stage,
  );
  const unavailable =
    paused ||
    variant?.capacity === 0 ||
    (!!variant && variant.preset_answers === undefined);
  const uploadPending = service.fields.some(
    (field) =>
      stageIndex(field.stage) <= stageIndex(stage) &&
      matches(field.visible_when, values, service.fields) &&
      uploads[field.key],
  );
  const liveSummary = !!journey && !variant && !previewPath && !onCommit;
  // R-062, PR-5: a custom boost's Goal step holds what the estimate needs;
  // optional estimate preferences go to Details, where the live estimate
  // runs as well. Forms without the journey (packages, previews) keep one
  // list.
  const split = !!journey && !variant;
  // D13: one "Where you play" question where the catalog allows it.
  const where = wherePairFor(service, config);
  const wherePair = !!where;
  const preferenceCandidate = (field: Field) =>
    split &&
    field.stage === "estimate" &&
    !isRankGoalField(service, field) &&
    service.fulfillment?.field !== field.key &&
    !field.required;
  // Build-36 run: a field that only an optional preference reveals and
  // requires ("Hero" behind "Single hero") stays beside it on Details, so
  // choosing it never adds a required answer to a step already left.
  const revealedByPreference = (field: Field) => {
    const controls = conditionFields(field.visible_when);
    return (
      controls.length > 0 &&
      controls.every((key) => {
        const control = service.fields.find((item) => item.key === key);
        return (
          !!control &&
          control !== field &&
          preferenceCandidate(control) &&
          !control.required_when
        );
      })
    );
  };
  const optionalPreference = (field: Field) =>
    preferenceCandidate(field) &&
    (!field.required_when || revealedByPreference(field));
  // The Rank Ladder's step (BT-03): the estimate stage of a custom boost.
  const ladderStep = stage === "estimate" && !variant;
  const goalProblems = ladderStep ? goalIssues(service, config, values, t) : [];
  const goalRule = service.rules.find((rule) => rule.kind === "progression");
  // D11: a paused or unavailable service names its note the same way, and
  // pressing Continue then moves focus to that note.
  const unavailableNote = `${useId()}-unavailable`;
  // D1: Continue looks unavailable but still works, and names the reason.
  const goalBlocked = unavailable
    ? unavailableNote
    : goalProblems.length > 0 && goalRule
      ? // The message text only, not the fix button beside it.
        `${climbMessageId(goalRule)}-text`
      : undefined;
  const estimateAnswers = visibleAnswers(service, raw, "estimate");
  const recap = split
    ? climbRecap(service, config, estimateAnswers, t)
    : undefined;
  const complete =
    service.fields
      .filter(
        (field) =>
          field.stage === "estimate" &&
          matches(field.visible_when, estimateAnswers, service.fields),
      )
      .every((field) => {
        const value = estimateAnswers[field.key];
        const required =
          field.required ||
          (!!field.required_when &&
            matches(field.required_when, estimateAnswers, service.fields));
        if (
          required &&
          (value === undefined ||
            value === "" ||
            (Array.isArray(value) && value.length === 0))
        )
          return false;
        if (
          isWinRateField(field) &&
          typeof value === "string" &&
          ["invalid", "legacy"].includes(parseWinRate(value).kind)
        )
          return false;
        return !rankUnitsError(service, config, field, estimateAnswers, t);
      }) &&
    // No estimate request without a valid climb (R-044, PR-3).
    (!!variant || goalIssues(service, config, estimateAnswers, t).length === 0);
  const live = useLiveEstimate({
    // On Details it runs only once a preference there changed the figure
    // (PR-5); arriving on Details sends no second request.
    enabled:
      liveSummary &&
      (stage === "estimate" || (stage === "order" && !estimate)) &&
      hydrated &&
      !unavailable &&
      !busy &&
      !valid,
    complete,
    slug,
    releaseID,
    service: service.key,
    answers: estimateAnswers,
    coupon,
  });
  const couponIssue =
    live.couponIdentity ||
    issues.find((issue) => issue.path === "coupon")?.message;
  // A coupon problem (new, or seen again at the next stage) opens the coupon
  // disclosure so the message is visible.
  const couponReveal = couponIssue ? JSON.stringify([couponIssue, stage]) : "";
  const [couponRevealed, setCouponRevealed] = useState("");
  if (couponReveal !== couponRevealed) {
    setCouponRevealed(couponReveal);
    if (couponReveal) setCouponOpen(true);
  }
  // The last figure stays while the debounce runs (H-BT03-2).
  const shownEstimate =
    estimate ??
    (!issues.length && !error && !busy
      ? (live.estimate ?? live.previous)
      : undefined);
  const priceState = unavailable
    ? "unavailable"
    : busy
      ? "checking"
      : issues.length
        ? "invalid"
        : live.state;
  const retryEstimate =
    !unavailable &&
    !busy &&
    !issues.length &&
    ["error", "expired"].includes(live.state)
      ? live.retry
      : undefined;
  const priceView = (liveSummary || estimate) && (
    <PriceEstimate
      estimate={shownEstimate}
      hasSurcharges={!!service.pricing?.surcharges?.length}
      fixed={!!variant}
      compact={liveSummary}
      context={climbWords(service, config, values, t)}
      waiting={goalWaiting(goalProblems, service, values)}
      state={priceState}
      message={live.message}
      retry={retryEstimate}
    />
  );
  /**
   * Applies answer changes together (one field, or the Rank Ladder's rank
   * and its stars), each through the linked-choice rules, then clears what
   * the change made stale.
   */
  function changeAnswers(patch: AnswerPatch) {
    let next = values;
    let automatic = automaticParents;
    let notice: LocalizedText = "";
    for (const [key, value] of Object.entries(patch)) {
      const linked = changeLinkedChoice(
        service,
        next,
        key,
        value,
        automatic,
        t,
      );
      next = linked.answers;
      automatic = linked.automatic;
      notice = linked.noticeMessage || notice;
    }
    setAutomaticParents(automatic);
    setChoiceNotice(notice);
    setRaw(retainOrderDetails(visibleAnswers(service, next, stage)));
    if (stage === "estimate") journey?.invalidate();
    setChanged(checked.current);
    setError(null);
    const keys = new Set(Object.keys(patch));
    // A submitted climb error belongs to one field but describes both endpoints.
    const nextGoalProblems =
      issues.length && goalProblems.length
        ? goalIssues(service, config, next, t)
        : [];
    setIssues((current) =>
      current
        .filter(
          (issue) =>
            !keys.has(issue.path) &&
            (!service.fields.some(
              (candidate) => candidate.key === issue.path,
            ) ||
              service.fields.some(
                (candidate) =>
                  candidate.key === issue.path &&
                  matches(candidate.visible_when, next, service.fields),
              )),
        )
        .flatMap((issue) =>
          goalProblems.some(
            (problem) =>
              problem.path === issue.path && problem.message === issue.message,
          )
            ? nextGoalProblems.filter((problem) => problem.path === issue.path)
            : [issue],
        ),
    );
    setValid(false);
    // PR-5: on Details, an estimate-stage preference changes the price, so
    // the Goal step's figure goes and the live estimate takes over.
    if (
      !journey ||
      stage === "estimate" ||
      Object.keys(patch).some((key) =>
        service.fields.some(
          (field) => field.key === key && field.stage === "estimate",
        ),
      )
    )
      setEstimate(null);
  }
  function retainOrderDetails(next: Answers): Answers {
    if (!journey || stage !== "estimate") return next;
    const details = Object.fromEntries(
      Object.entries(raw).filter(([key]) =>
        service.fields.some(
          (field) => field.key === key && field.stage === "order",
        ),
      ),
    );
    return visibleAnswers(service, { ...details, ...next }, "order");
  }
  async function submit(
    event?: SubmitEvent<HTMLFormElement>,
    advance = false,
    quiet = false,
  ) {
    event?.preventDefault();
    if (unavailable) {
      document.getElementById(unavailableNote)?.focus();
      return;
    }
    if (!hydrated || busy || uploadPending) return;
    const preferenceIssues = service.fields
      .filter(
        (field) =>
          isWinRateField(field) &&
          typeof values[field.key] === "string" &&
          ["invalid", "legacy"].includes(
            parseWinRate(values[field.key] as string).kind,
          ),
      )
      .map((field) => ({
        path: field.key,
        message: localizedText(
          "catalog:dynamicForm.chooseAWinRatePreferenceAndEnterValid",
          {
            defaultValue:
              "Choose a win-rate preference and enter valid percentages before continuing.",
          },
        ),
      }));
    // R-042, R-044: on the Goal step a missing rank, an invalid goal or
    // missing current stars never reaches the server, gets no price and
    // never advances; later steps still refuse a goal below the current rank.
    const whereKeys = where ? [where.parent.key, where.child.key] : [];
    const stepIssues = ladderStep
      ? [
          ...goalIssues(service, config, values, t),
          // R-061: an early Continue names every other required answer on
          // the Goal step and focuses the first; the server still checks.
          ...(split
            ? service.fields
                .filter(
                  (field) =>
                    field.stage === "estimate" &&
                    !isRankGoalField(service, field) &&
                    !optionalPreference(field) &&
                    matches(field.visible_when, values, service.fields) &&
                    (field.required ||
                      (!!field.required_when &&
                        matches(
                          field.required_when,
                          values,
                          service.fields,
                        ))) &&
                    (values[field.key] === undefined ||
                      values[field.key] === "" ||
                      (Array.isArray(values[field.key]) &&
                        (values[field.key] as unknown[]).length === 0)),
                )
                .map((field) => ({
                  path: field.key,
                  message:
                    where &&
                    [where.parent.key, where.child.key].includes(field.key)
                      ? t("dynamicForm.chooseWhereYouPlay", {
                          defaultValue: "Choose where you play.",
                        })
                      : ["select", "radio", "multiselect", "boolean"].includes(
                            field.type,
                          )
                        ? t("dynamicForm.chooseAnOption", {
                            defaultValue: "Choose an option.",
                          })
                        : t("dynamicForm.enterAValue", {
                            defaultValue: "Enter a value.",
                          }),
                }))
                // "Where you play" is one question: name it once.
                .filter(
                  (issue, index, all) =>
                    !whereKeys.includes(issue.path) ||
                    all.findIndex((other) => whereKeys.includes(other.path)) ===
                      index,
                )
            : []),
        ]
      : climbsBelow(service, config, values).map((rule) => ({
          path: rule.to,
          message: t("dynamicForm.chooseAGoalAboveYourCurrentRank", {
            defaultValue: "Choose a goal above your current rank.",
          }),
        }));
    // R-064: a time zone answer must be a real zone (uxpro round 4 F-2).
    const zoneIssues = service.fields
      .filter(
        (field) =>
          isTimezoneField(field) &&
          stageIndex(field.stage) <= stageIndex(stage) &&
          matches(field.visible_when, values, service.fields) &&
          typeof values[field.key] === "string" &&
          values[field.key] !== "" &&
          !isKnownZone(values[field.key] as string),
      )
      .map((field) => ({ path: field.key, message: zoneMessage }));
    if (preferenceIssues.length || stepIssues.length || zoneIssues.length) {
      if (!quiet)
        setIssues([...preferenceIssues, ...stepIssues, ...zoneIssues]);
      setValid(false);
      if (stepIssues.length && (!journey || stage === "estimate"))
        setEstimate(null);
      return;
    }
    const sequence = ++requestSequence.current;
    setBusy(true);
    setPackageRefreshed(false);
    setError(null);
    setIssues([]);
    setValid(false);
    if (!journey || stage === "estimate") setEstimate(null);
    setChanged(false);
    try {
      const result = await post(
        validationPath ??
          previewPath ??
          `/catalog/games/${encodeURIComponent(slug)}/validate`,
        {
          release_id: releaseID,
          service: service.key,
          stage,
          package: pack,
          variant: variant?.key ?? "",
          answers: values,
        },
        validationSchema,
      );
      if (sequence !== requestSequence.current) return;
      checked.current = true;
      if (!quiet) setIssues(result.issues);
      if (result.issues.length === 0)
        setRaw(retainOrderDetails(result.answers));
      if (
        result.issues.length === 0 &&
        !onCommit &&
        ((coupon.trim() !== "" &&
          (stage === "estimate" || variant || service.pricing)) ||
          (!variant && stage === "estimate") ||
          // A preference changed on Details: price the new answers too.
          (!variant && !!journey && stage === "order" && !estimate))
      ) {
        const price = await post(
          coupon.trim() !== ""
            ? `/catalog/games/${encodeURIComponent(slug)}/discount`
            : previewPath
              ? previewPath.replace("validate-preview", "estimate-preview")
              : `/catalog/games/${encodeURIComponent(slug)}/estimate`,
          {
            release_id: releaseID,
            service: service.key,
            // An estimate on Details prices the estimate answers only, as
            // the live estimate does; a coupon check keeps the full set.
            answers:
              stage === "order" && coupon.trim() === ""
                ? visibleAnswers(service, result.answers, "estimate")
                : result.answers,
            ...(coupon.trim() !== ""
              ? {
                  code: coupon.trim(),
                  stage,
                  package: pack,
                  variant: variant?.key ?? "",
                }
              : {}),
          },
          estimateSchema,
        );
        if (sequence !== requestSequence.current) return;
        setEstimate(price);
        if (!quiet) setIssues(price.issues);
        setValid(price.issues.length === 0);
        if (
          advance &&
          price.issues.length === 0 &&
          ["estimated", "manual_review"].includes(price.outcome)
        )
          journey?.review();
      } else {
        setValid(result.issues.length === 0);
        if (advance && result.issues.length === 0) journey?.review();
      }
    } catch (cause) {
      if (sequence !== requestSequence.current) return;
      setValid(false);
      if (quiet) return;
      setError(cause);
      if (cause instanceof APIError) {
        setIssues(cause.issues);
        if (cause.issues.some((issue) => issue.path === "coupon")) {
          setEstimate(null);
          if (journey && stage === "order") {
            setKeepRejectedIssues(true);
            journey.edit();
          }
        }
      }
    } finally {
      setBusy(false);
    }
  }
  // The review dialog is open while the checked order is shown for review.
  const reviewOpen =
    valid &&
    !uploadPending &&
    stage === "order" &&
    !previewPath &&
    !unavailable &&
    !onCommit;
  const routeOpen = reviewRoute?.open ?? false;
  const setRoute = reviewRoute?.set;
  const declineRoute = reviewRoute?.decline;
  const lastReview = useRef({ dialog: false, route: false });
  // Forward into the review entry runs the same check as Review order; once
  // it settles, `forwardChecked` counts up so the outcome can be read.
  const [forwardChecked, setForwardChecked] = useState(0);
  // The count that marks this check as settled (0: none is waiting).
  const forwardPending = useRef(0);
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    if (!setRoute) return;
    const last = lastReview.current;
    lastReview.current = { dialog: reviewOpen, route: routeOpen };
    if (reviewOpen && !last.dialog && !routeOpen) setRoute(true);
    else if (!reviewOpen && last.dialog && routeOpen) setRoute(false);
    // Back (or any address change) left the review: close the dialog.
    else if (reviewOpen && last.route && !routeOpen) {
      reviewClosed.current = true;
      setValid(false);
    }
    // Forward (or any address change) arrived at the review entry with the
    // dialog closed: check the order as Review order does. It passes and the
    // dialog opens, or it fails, the issues show and the entry is Details.
    else if (routeOpen && !last.route && !reviewOpen && stage === "order") {
      forwardPending.current = forwardChecked + 1;
      queueMicrotask(() => {
        void submitRef.current(undefined, false).finally(() => {
          setForwardChecked((count) => count + 1);
        });
      });
    }
  }, [reviewOpen, routeOpen, setRoute, stage, forwardChecked]);
  useEffect(() => {
    if (!forwardPending.current || forwardChecked < forwardPending.current)
      return;
    forwardPending.current = 0;
    if (routeOpen && !reviewOpen) declineRoute?.();
  }, [forwardChecked, routeOpen, reviewOpen, declineRoute]);
  // Returning from sign-in reopens a package's review when its restored answers
  // still pass. Private details are never saved, so a failed check here stays
  // quiet and the customer simply completes the form.
  const resumedReview = useRef(false);
  useEffect(() => {
    if (resumedReview.current || !hydrated) return;
    resumedReview.current = true;
    if (
      variant &&
      !previewPath &&
      !onCommit &&
      new URLSearchParams(window.location.search).get("step") === "review"
    )
      queueMicrotask(() => void submit(undefined, false, true));
  });
  return (
    <FieldValidation value={validation}>
      <form
        className="dynamic-form guided-configuration"
        ref={form}
        onSubmit={(event) =>
          void submit(event, !!journey && stage === "estimate")
        }
        noValidate
      >
        {/* Announced, not drawn: the disabled fieldset already shows the
            form isn't ready, and a visible line here would be removed at
            hydration and pull the form up 51 px (BT-03 §8.2 CLS). */}
        {!hydrated && (
          <p role="status" className="sr-only">
            {t("dynamicForm.preparingYourForm", {
              defaultValue: "Preparing your form…",
            })}
          </p>
        )}
        <noscript>
          {t("dynamicForm.javaScriptIsNeededToConfigureAndSubmit", {
            defaultValue: "Turn on JavaScript to set up and submit an order.",
          })}
        </noscript>
        <div className="configuration-layout">
          <fieldset disabled={!hydrated || unavailable}>
            <legend className="sr-only">
              {variant
                ? t("dynamicForm.yourDeliveryInformation", {
                    defaultValue: "Your delivery information",
                  })
                : t("dynamicForm.serviceSelections", {
                    defaultValue: "{{service}} selections",
                    service: service.name,
                  })}
            </legend>
            <fieldset className="busy-fields" disabled={busy}>
              {heading}
              {choiceNotice && (
                <p role="status">
                  {resolveLocalizedText(choiceNotice, t, locale)}
                </p>
              )}
              {/* R-060: Details opens with the climb as one line, not a stage,
                so the first Details field is in the first screen. */}
              {journey && stage === "order" && !variant && recap && (
                <p className="configuration-recap">
                  <span aria-hidden="true">{recap.text}</span>
                  <span className="sr-only">
                    {t("dynamicForm.yourGoalSpoken", {
                      defaultValue: "Your goal: {{goal}}.",
                      goal: recap.spoken,
                    })}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <button
                    type="button"
                    className="list-text-button"
                    onClick={journey.edit}
                  >
                    {t("dynamicForm.editGoal", { defaultValue: "Edit goal" })}
                  </button>
                </p>
              )}
              {[
                {
                  id: "goal",
                  title: t("dynamicForm.yourGoal", {
                    defaultValue: "Your goal",
                  }),
                  fields: service.fields.filter((field) =>
                    isRankGoalField(service, field),
                  ),
                },
                {
                  id: "play-mode",
                  title: t("dynamicForm.playMode", {
                    defaultValue: "Play mode",
                  }),
                  fields: service.fields.filter(
                    (field) =>
                      !isRankGoalField(service, field) &&
                      service.fulfillment?.field === field.key,
                  ),
                },
                {
                  id: "preferences",
                  // R-062: with the Goal / Details split, only the required
                  // estimate fields stay here; optional ones move to Details.
                  title: split
                    ? wherePair
                      ? t("dynamicForm.whereAndWhen", {
                          defaultValue: "Where and when",
                        })
                      : t("dynamicForm.moreAboutYourBoost", {
                          defaultValue: "More about your boost",
                        })
                    : t("dynamicForm.yourPreferences", {
                        defaultValue: "Your preferences",
                      }),
                  fields: service.fields.filter(
                    (field) =>
                      !isRankGoalField(service, field) &&
                      service.fulfillment?.field !== field.key &&
                      field.stage === "estimate" &&
                      !optionalPreference(field),
                  ),
                },
                // On Details the order's own fields come first, so the first
                // screen holds "Your timezone" (R-060); optional preferences
                // follow.
                ...(stage === "order"
                  ? []
                  : [
                      {
                        id: "optional-preferences",
                        title: t("dynamicForm.yourPreferences", {
                          defaultValue: "Your preferences",
                        }),
                        fields: service.fields.filter(optionalPreference),
                      },
                    ]),
                {
                  id: "details",
                  title: t("dynamicForm.orderDetails", {
                    defaultValue: "Order details",
                  }),
                  fields: service.fields.filter(
                    (field) =>
                      !isRankGoalField(service, field) &&
                      service.fulfillment?.field !== field.key &&
                      field.stage !== "estimate",
                  ),
                },
                ...(stage === "order"
                  ? [
                      {
                        id: "optional-preferences",
                        title: t("dynamicForm.yourPreferences", {
                          defaultValue: "Your preferences",
                        }),
                        fields: service.fields.filter(optionalPreference),
                      },
                    ]
                  : []),
              ]
                .map((group) => ({
                  ...group,
                  fields: group.fields.filter(
                    (field) =>
                      (!variant ||
                        variant.required_fields.includes(field.key)) &&
                      stageIndex(field.stage) <= stageIndex(stage) &&
                      (!journey ||
                        (stage === "estimate"
                          ? !optionalPreference(field)
                          : stage !== "order" ||
                            field.stage === "order" ||
                            optionalPreference(field))) &&
                      matches(field.visible_when, values, service.fields),
                  ),
                }))
                .filter((group) => group.fields.length > 0)
                .map((group) => (
                  <section
                    className="configuration-group"
                    key={group.id}
                    aria-label={group.title}
                  >
                    <h2>{group.title}</h2>
                    <BoostConfigurationFields
                      // Catalog structure, not the game's slug, decides these
                      // groupings (audit §7.2).
                      preferences={
                        !variant &&
                        (group.id === "optional-preferences" ||
                          (group.id === "preferences" && !split))
                      }
                      countingHelp={
                        stage === "estimate" && !variant && group.id === "goal"
                      }
                      issues={issues}
                      change={changeAnswers}
                      issueFor={(key) =>
                        fieldIssueMessage(
                          issues.find((issue) => issue.path === key)?.message ??
                            "",
                          t,
                          locale,
                        ) || undefined
                      }
                      fields={group.fields}
                      service={service}
                      config={config}
                      values={values}
                      slug={slug}
                      enhanced={
                        group.id === "goal" && stage === "estimate" && !variant
                      }
                      renderField={(field, presentation) =>
                        where &&
                        [where.parent.key, where.child.key].includes(
                          field.key,
                        ) &&
                        group.fields.includes(where.parent) &&
                        group.fields.includes(where.child) ? (
                          field.key === where.parent.key ? (
                            <WhereYouPlay
                              key="where-you-play"
                              pair={where}
                              values={values}
                              change={changeAnswers}
                              disabled={!hydrated || busy || unavailable}
                              error={
                                fieldIssueMessage(
                                  issues.find(
                                    (issue) =>
                                      issue.path === where.parent.key ||
                                      issue.path === where.child.key,
                                  )?.message ?? "",
                                  t,
                                  locale,
                                ) || undefined
                              }
                            />
                          ) : null
                        ) : (
                          <Input
                            key={`${field.key}:${String(uploadEpoch)}`}
                            presentation={
                              presentation ??
                              // Play mode reads as radio cards (04 §5.2), and so
                              // does every other single choice here (#643).
                              ((field.key === service.fulfillment?.field &&
                                field.type === "select" &&
                                stage === "estimate") ||
                              field.type === "radio"
                                ? { kind: "choice-cards" }
                                : undefined)
                            }
                            field={rankUnitsField(
                              service,
                              config,
                              // The counting help moves into "How to count stars".
                              stage === "estimate" &&
                                !variant &&
                                service.rules.some(
                                  (rule) =>
                                    rule.kind === "progression" &&
                                    [rule.from_units, rule.to_units].includes(
                                      field.key,
                                    ),
                                )
                                ? { ...field, help: "" }
                                : repeatsHelp(group.fields, field)
                                  ? { ...field, help: "" }
                                  : field,
                              values,
                              t,
                            )}
                            intake={
                              !previewPath &&
                              field.type === "attachment" &&
                              (!onCommit || intakeScope)
                                ? {
                                    scope: uploadScope,
                                    onSignIn: () => {
                                      saveConfigurationDraft(
                                        releaseID,
                                        service,
                                        config,
                                        pack,
                                        variant?.key ?? "",
                                        values,
                                        automaticParents,
                                      );
                                    },
                                    pending: (pending) => {
                                      setUploads((previous) =>
                                        previous[field.key] === pending
                                          ? previous
                                          : {
                                              ...previous,
                                              [field.key]: pending,
                                            },
                                      );
                                    },
                                  }
                                : undefined
                            }
                            config={config}
                            choiceState={packageChoiceState(
                              service,
                              config,
                              field,
                              values,
                              automaticParents,
                              variant,
                              t,
                            )}
                            value={values[field.key]}
                            required={
                              field.required ||
                              (!!field.required_when &&
                                matches(
                                  field.required_when,
                                  values,
                                  service.fields,
                                )) ||
                              (variant?.required_fields.includes(field.key) ??
                                false)
                            }
                            change={(value) => {
                              changeAnswers({ [field.key]: value });
                            }}
                            rangeError={rankUnitsMessage(
                              service,
                              config,
                              field,
                              values,
                              t,
                            )}
                            error={
                              fieldIssueMessage(
                                issues.find((issue) => issue.path === field.key)
                                  ?.message ?? "",
                                t,
                                locale,
                              ) || undefined
                            }
                          />
                        )
                      }
                    />
                  </section>
                ))}
              {!previewPath &&
                (!journey || stage === "estimate") &&
                (stage === "estimate" || stage === "order") && (
                  <Disclosure
                    className="configuration-coupon"
                    open={couponOpen}
                    onToggle={setCouponOpen}
                    summary={
                      coupon.trim()
                        ? t("dynamicForm.couponSummary", {
                            defaultValue: "Coupon · {{code}}",
                            code: coupon.trim(),
                          })
                        : t("dynamicForm.addACoupon", {
                            defaultValue: "Add a coupon",
                          })
                    }
                  >
                    <Text
                      name="coupon"
                      label={t("dynamicForm.couponCodeOptional", {
                        defaultValue: "Coupon code (optional)",
                      })}
                      value={coupon}
                      maxLength={40}
                      error={live.couponError}
                      help={
                        salePercent !== undefined
                          ? t(
                              "dynamicForm.codesDonTCombineWithDiscountsWeUse",
                              {
                                defaultValue:
                                  "Codes don’t combine with discounts. We use whichever gives the lower price.",
                              },
                            )
                          : t("dynamicForm.oneCodePerOrder", {
                              defaultValue: "One code per order.",
                            })
                      }
                      change={(code) => {
                        setCoupon(code);
                        journey?.invalidate();
                        setChanged(checked.current);
                        setEstimate(null);
                        setValid(false);
                        setError(null);
                      }}
                    />
                  </Disclosure>
                )}
              {shownEstimate?.coupon_outcome && coupon.trim() && (
                <p role="status" className="coupon-outcome">
                  {couponOutcome(
                    shownEstimate,
                    coupon.trim(),
                    salePercent,
                    t,
                    locale,
                  )}
                </p>
              )}
              {journey && stage === "order" && (
                <p>
                  <button
                    type="button"
                    className="button secondary compact"
                    disabled={uploadPending}
                    onClick={journey.edit}
                  >
                    {t("dynamicForm.editChoices", {
                      defaultValue: "Edit choices",
                    })}
                  </button>
                </p>
              )}
              {service.fields.some(
                (field) =>
                  ["short_text", "long_text", "attachment"].includes(
                    field.type,
                  ) &&
                  (!variant || variant.required_fields.includes(field.key)) &&
                  (!journey || stage !== "order" || field.stage === "order") &&
                  stageIndex(field.stage) <= stageIndex(stage) &&
                  matches(field.visible_when, values, service.fields),
              ) && (
                <p className="quiet">
                  {t("dynamicForm.keepGamePasswordsAndRecoveryCodesOut", {
                    defaultValue:
                      "Keep game passwords and recovery codes out of this form.",
                  })}
                </p>
              )}
            </fieldset>
            {/* R-062: one Continue. The custom boost's is in the summary
                card (from 1440 px) and the bottom bar (below it). */}
            {!liveSummary && !onCommit && <SwitchedNotice refusal={switched} />}
            {!liveSummary && (
              <div className="configuration-actions">
                <Button
                  className="button"
                  ref={continueButton}
                  type="submit"
                  disabled={uploadPending}
                  aria-disabled={goalBlocked ? true : undefined}
                  aria-describedby={goalBlocked}
                  busy={busy}
                  busyLabel={t("dynamicForm.checking", {
                    defaultValue: "Checking…",
                  })}
                >
                  {submitLabel}
                </Button>
              </div>
            )}
            {packageRefreshed && (
              <p role="status">
                {t("dynamicForm.packageRefreshedCheckTheCurrentDetailsAnd", {
                  defaultValue:
                    "Package refreshed. Check the current details and price again.",
                })}
              </p>
            )}
            {service.fulfillment && (
              <Disclosure
                className="configuration-privacy quiet"
                summary={t("dynamicForm.howYourInformationIsShared", {
                  defaultValue: "How your information is shared",
                })}
              >
                <p>
                  {t("dynamicForm.sharedFields", {
                    defaultValue:
                      "After payment, your assigned booster can see these fields: {{fields}}. Game access is requested separately, and only when the booster plays on your account.",
                    fields:
                      service.fields
                        .filter((field) =>
                          service.fulfillment?.share_fields.includes(field.key),
                        )
                        .map((field) => field.label)
                        .join(", ") ||
                      t("dynamicForm.none", { defaultValue: "none" }),
                  })}
                </p>
              </Disclosure>
            )}
          </fieldset>
          {/* F-04: on a package page the price card carries the price, so
              "Your package" shows only when a coupon priced it here. */}
          {!previewPath &&
            !onCommit &&
            !simplePackage &&
            (!variant || estimate) && (
              <SelectionSummary
                config={config}
                service={service}
                values={goalSummaryValues(service, config, values)}
                barBlocked={goalBlocked}
                barDisabled={uploadPending}
                stage={stage}
                fixed={!!variant}
                editableFields={variant?.required_fields}
                compact={liveSummary}
                price={
                  // The climb leads the card (canvas Configurator); the
                  // estimate's own live line already speaks it.
                  liveSummary && recap ? (
                    <>
                      <p className="configuration-climb" aria-hidden="true">
                        <span dir="auto">{recap.from}</span>
                        <Icon name="arrow-right" size="sm" directional />
                        <span dir="auto" data-goal>
                          {recap.to}
                        </span>
                      </p>
                      {priceView}
                    </>
                  ) : (
                    priceView
                  )
                }
                pricingHref={liveSummary ? pricingHref : undefined}
                retry={liveSummary ? retryEstimate : undefined}
                notice={
                  liveSummary && switched ? (
                    <SwitchedNotice refusal={switched} />
                  ) : undefined
                }
                barAmount={
                  liveSummary && shownEstimate?.outcome === "estimated"
                    ? {
                        currency: shownEstimate.currency,
                        minor: shownEstimate.amount_minor,
                      }
                    : undefined
                }
                barEstimate={
                  liveSummary
                    ? shownEstimate?.outcome === "estimated"
                      ? formatMoney(
                          shownEstimate.amount_minor,
                          shownEstimate.currency,
                        )
                      : shownEstimate?.outcome === "manual_review"
                        ? t("dynamicForm.staffWillQuote", {
                            defaultValue: "Our team will quote",
                          })
                        : // The card's rule on both steps (R-045): a price
                          // being worked out reads Updating…, never "none".
                          priceState === "checking"
                          ? t("priceEstimate.updating", {
                              defaultValue: "Updating…",
                            })
                          : t("dynamicForm.noEstimateYet", {
                              defaultValue: "No estimate yet",
                            })
                    : undefined
                }
                barAction={
                  liveSummary
                    ? stage === "estimate"
                      ? t("dynamicForm.continue", { defaultValue: "Continue" })
                      : t("dynamicForm.reviewOrder", {
                          defaultValue: "Review order",
                        })
                    : undefined
                }
                state={
                  unavailable
                    ? "unavailable"
                    : busy
                      ? "checking"
                      : error
                        ? "error"
                        : issues.length
                          ? "invalid"
                          : shownEstimate?.outcome === "manual_review"
                            ? "manual"
                            : shownEstimate?.outcome === "estimated"
                              ? "estimated"
                              : valid
                                ? "valid"
                                : liveSummary && live.state === "checking"
                                  ? "checking"
                                  : liveSummary && live.state === "error"
                                    ? "error"
                                    : liveSummary && live.state === "invalid"
                                      ? "invalid"
                                      : changed
                                        ? "changed"
                                        : "unchecked"
                }
              />
            )}
        </div>
        <Issues issues={issues} />
        {/* The order page around a revision says who is signed in, once. */}
        <ErrorNotice error={onCommit && switched ? null : error} hideIssues />
        {uploadPending && (
          <p role="status">
            {t("dynamicForm.finishCheckingOrRemoveTheSelectedImage", {
              defaultValue:
                "Finish checking or remove the selected image before continuing.",
            })}
          </p>
        )}
        {valid && !uploadPending && (
          <p role="status">
            {t("dynamicForm.selectionsCheckedNoOrderHasBeenCreated", {
              defaultValue:
                "Selections checked. No order has been created yet.",
            })}
          </p>
        )}
        {(previewPath || onCommit || simplePackage) && priceView}
        {valid &&
          !uploadPending &&
          stage === "order" &&
          !previewPath &&
          !unavailable &&
          (onCommit ? (
            <Action
              variant="primary"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setError(null);
                void onCommit(values, coupon)
                  .catch((cause: unknown) => {
                    setError(cause);
                  })
                  .finally(() => {
                    setBusy(false);
                  });
              }}
            >
              {t("dynamicForm.saveRevisedRequest", {
                defaultValue: "Save revised request",
              })}
            </Action>
          ) : (
            <SubmitOrder
              onRefreshPackage={
                refreshPackage &&
                (async () => {
                  await refreshPackage();
                  setPackageRefreshed(true);
                  setValid(false);
                  setEstimate(null);
                })
              }
              onIssues={(next) => {
                setIssues(next);
                // Every rejected field is on the page behind the modal, so
                // any issue closes it and focus moves to the first wrong field.
                setValid(false);
                if (next.some((issue) => issue.path === "coupon"))
                  setEstimate(null);
                if (
                  journey &&
                  next.some(
                    (issue) =>
                      issue.path === "coupon" ||
                      service.fields.some(
                        (field) =>
                          field.stage === "estimate" &&
                          (issue.path === field.key ||
                            issue.path.startsWith(field.key + ".")),
                      ),
                  )
                ) {
                  setKeepRejectedIssues(true);
                  journey.edit();
                }
              }}
              onClose={() => {
                reviewClosed.current = true;
                setValid(false);
              }}
              onEditGoal={
                journey &&
                (() => {
                  // The Goal step's title takes focus (catalog/public).
                  setValid(false);
                  journey.edit();
                })
              }
              item={
                variant
                  ? [
                      config.packages.find((entry) => entry.key === pack)?.name,
                      variant.name,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : `${config.name} · ${service.name}`
              }
              buying={
                variant
                  ? [
                      ...answerFacts(
                        service.fields.filter((field) =>
                          Object.hasOwn(
                            variant.preset_answers ?? {},
                            field.key,
                          ),
                        ),
                        variant.preset_answers ?? {},
                        config,
                        service,
                        t,
                        locale,
                      ),
                      ...(variant.delivery_max_hours > 0
                        ? [
                            {
                              label: t("dynamicForm.estimatedDelivery", {
                                defaultValue: "Estimated delivery",
                              }),
                              value: t("dynamicForm.deliveryAfterPayment", {
                                defaultValue:
                                  "{{minimum}}–{{maximum}} hours after payment and any needed access",
                                minimum: formatNumber(
                                  variant.delivery_min_hours,
                                ),
                                maximum: formatNumber(
                                  variant.delivery_max_hours,
                                ),
                              }),
                            },
                          ]
                        : []),
                      ...(coupon.trim()
                        ? [
                            {
                              label: t("dynamicForm.coupon", {
                                defaultValue: "Coupon",
                              }),
                              value: coupon.trim(),
                            },
                          ]
                        : []),
                    ]
                  : coupon.trim()
                    ? [
                        {
                          label: t("dynamicForm.coupon", {
                            defaultValue: "Coupon",
                          }),
                          value: coupon.trim(),
                        },
                      ]
                    : []
              }
              details={answerFacts(
                service.fields.filter(
                  (field) =>
                    (!variant || variant.required_fields.includes(field.key)) &&
                    stageIndex(field.stage) <= stageIndex(stage) &&
                    matches(field.visible_when, values, service.fields),
                ),
                values,
                config,
                service,
                t,
                locale,
              )}
              intakeKey={uploadScope}
              onSignIn={() => {
                saveConfigurationDraft(
                  releaseID,
                  service,
                  config,
                  pack,
                  variant?.key ?? "",
                  values,
                  automaticParents,
                );
              }}
              slug={slug}
              service={service.key}
              releaseID={releaseID}
              pack={pack}
              variant={variant}
              answers={values}
              coupon={coupon}
              estimate={estimate}
              variantPrice={variantPrice}
              setBusy={setBusy}
            />
          ))}
        {unavailable && (
          <p role="status" id={unavailableNote} tabIndex={-1}>
            {t("priceEstimate.thisOfferingIsCurrentlyUnavailable", {
              defaultValue: "This isn’t available to order right now.",
            })}
          </p>
        )}
      </form>
    </FieldValidation>
  );
}

/** The field keys a visibility or requirement condition reads. */
function conditionFields(condition: Condition | undefined): string[] {
  if (!condition) return [];
  return [
    ...(condition.field ? [condition.field] : []),
    ...condition.children.flatMap(conditionFields),
  ];
}

export default function DynamicForm(
  props: ComponentProps<typeof ConfigurationForm>,
) {
  const { t } = useI18n("catalog");
  const raw = useSyncExternalStore(subscribeDraft, draftSnapshot, () => null);
  const [startedOver, setStartedOver] = useState(false);
  const restored =
    !startedOver &&
    !props.previewPath &&
    !props.onCommit &&
    !props.initialAnswers
      ? restoreConfiguration(
          raw,
          props.releaseID,
          props.service,
          props.config,
          props.pack ?? "",
          props.variant?.key ?? "",
        )
      : null;
  const [restoredKey, setRestoredKey] = useState<string | null>(null);
  if (restored && raw && raw !== restoredKey) setRestoredKey(raw);
  return (
    <>
      {restored && (
        // 04 §5.2 states: a quiet notice with "Start over".
        <div className="configuration-resumed">
          <p role="status">
            {t("dynamicForm.weRestoredYourLastChoicesReEnterPrivate", {
              defaultValue:
                "We restored your last choices. Re-enter private details and consent before submitting.",
            })}
          </p>
          <button
            type="button"
            className="btn"
            data-variant="quiet"
            data-size="sm"
            onClick={() => {
              clearConfigurationDraft();
              setStartedOver(true);
            }}
          >
            {t("dynamicForm.startOver", { defaultValue: "Start over" })}
          </button>
        </div>
      )}
      <ConfigurationForm
        {...props}
        service={
          props.variant
            ? packageService(props.service, props.variant)
            : props.service
        }
        // An unrelated or expired saved draft must not remount this form and
        // discard current input when the client storage snapshot becomes ready.
        key={startedOver ? "started-over" : (restoredKey ?? "fresh")}
        initialAnswers={props.initialAnswers ?? restored ?? {}}
        initialAutomaticParents={
          restored && raw
            ? restoreDraftParents(raw, props.service, restored)
            : props.initialAutomaticParents
        }
      />
    </>
  );
}
