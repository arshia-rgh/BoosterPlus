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
  climbWords,
  NumberStepper,
  RankPicker,
  rankUnitsMessage,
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
  type SubmitEvent,
} from "react";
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
  type Field,
  type Service,
  type Variant,
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";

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
  return field.unit ? `${text} ${field.unit}` : text;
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
            value: goalLine(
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
  const { t, locale } = useI18n("catalog");
  const validation = useContext(FieldValidation);
  const name = validationName ?? field.key;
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
          label: field.label,
        });
    },
    [name, field.label, id, register],
  );
  const description = [
    field.help || choiceState?.hint ? helpId : "",
    error ? errorId : "",
  ]
    .filter(Boolean)
    .join(" ");
  const label = required
    ? t("dynamicForm.requiredField", {
        defaultValue: "{{field}} (required)",
        field: field.label,
      })
    : field.label;
  // One convention per form (DESIGN §6.3): optional fields are marked;
  // "required" stays in the accessible name without being drawn.
  const labelContent = (
    <>
      {field.label}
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
  else if (field.type === "rank" && presentation?.kind === "rank-cards")
    control = (
      <RankPicker
        id={id}
        legend={labelContent}
        options={options}
        value={scalar}
        change={change}
        describedBy={description || undefined}
        invalid={!!error}
        disabled={choiceState?.disabled}
        slug={presentation.slug}
        floor={presentation.floor}
      />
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
            <option key={option.key} value={option.key}>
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
            <p>{label}</p>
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
          {field.unit &&
            !field.label.toLowerCase().includes(field.unit.toLowerCase()) &&
            ` · ${field.unit}`}
        </label>
        <NumberStepper
          id={id}
          label={field.label}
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
  } else if (field.type === "long_text")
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
          {field.unit &&
            !field.label.toLowerCase().includes(field.unit.toLowerCase()) &&
            ` · ${field.unit}`}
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
              {error}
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
      {(field.help || choiceState?.hint) && (
        <p id={helpId} className="quiet">
          {field.help} {choiceState?.hint}
        </p>
      )}
      {error && !isWinRateField(field) && field.type !== "cosmetics" && (
        <p id={errorId} className="field-error">
          {error}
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
  const [packageRefreshed, setPackageRefreshed] = useState(false);
  useEffect(() => {
    if (packageRefreshed && !busy) continueButton.current?.focus();
  }, [packageRefreshed, busy]);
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
              "Saved categories match your choices. All choices remain available; use the limit button to narrow them.",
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
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [service.fields]);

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
      continueButton.current?.focus();
    }
  }, [valid]);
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
  const estimateAnswers = visibleAnswers(service, raw, "estimate");
  const complete = service.fields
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
    });
  const live = useLiveEstimate({
    enabled:
      liveSummary &&
      stage === "estimate" &&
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
  const shownEstimate =
    estimate ?? (!issues.length && !error && !busy ? live.estimate : undefined);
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
      state={priceState}
      message={live.message}
      retry={retryEstimate}
    />
  );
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
    if (!hydrated || busy || unavailable || uploadPending) return;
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
    if (preferenceIssues.length) {
      if (!quiet) setIssues(preferenceIssues);
      setValid(false);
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
      if (!quiet) setIssues(result.issues);
      if (result.issues.length === 0)
        setRaw(retainOrderDetails(result.answers));
      if (
        result.issues.length === 0 &&
        !onCommit &&
        ((coupon.trim() !== "" &&
          (stage === "estimate" || variant || service.pricing)) ||
          (!variant && stage === "estimate"))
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
            answers: result.answers,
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
        {!hydrated && (
          <p role="status">
            {t("dynamicForm.preparingYourForm", {
              defaultValue: "Preparing your form…",
            })}
          </p>
        )}
        <noscript>
          {t("dynamicForm.javaScriptIsNeededToConfigureAndSubmit", {
            defaultValue:
              "JavaScript is needed to configure and submit an order.",
          })}
        </noscript>
        <div className="configuration-layout">
          <fieldset disabled={!hydrated || busy || unavailable}>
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
            {choiceNotice && (
              <p role="status">
                {resolveLocalizedText(choiceNotice, t, locale)}
              </p>
            )}
            {[
              {
                id: "goal",
                title: t("dynamicForm.yourGoal", { defaultValue: "Your goal" }),
                fields: service.fields.filter((field) =>
                  isRankGoalField(service, field),
                ),
              },
              {
                id: "play-mode",
                title: t("dynamicForm.playMode", { defaultValue: "Play mode" }),
                fields: service.fields.filter(
                  (field) =>
                    !isRankGoalField(service, field) &&
                    service.fulfillment?.field === field.key,
                ),
              },
              {
                id: "preferences",
                title: t("dynamicForm.yourPreferences", {
                  defaultValue: "Your preferences",
                }),
                fields: service.fields.filter(
                  (field) =>
                    !isRankGoalField(service, field) &&
                    service.fulfillment?.field !== field.key &&
                    field.stage === "estimate",
                ),
              },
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
            ]
              .map((group) => ({
                ...group,
                fields: group.fields.filter(
                  (field) =>
                    (!variant || variant.required_fields.includes(field.key)) &&
                    stageIndex(field.stage) <= stageIndex(stage) &&
                    (!journey ||
                      stage !== "order" ||
                      field.stage === "order") &&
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
                      stage === "estimate" &&
                      !variant &&
                      group.id === "preferences"
                    }
                    countingHelp={
                      stage === "estimate" && !variant && group.id === "goal"
                    }
                    issues={issues}
                    fields={group.fields}
                    service={service}
                    config={config}
                    values={values}
                    slug={slug}
                    enhanced={
                      group.id === "goal" && stage === "estimate" && !variant
                    }
                    renderField={(field, presentation) => (
                      <Input
                        key={`${field.key}:${String(uploadEpoch)}`}
                        presentation={
                          presentation ??
                          // Play mode reads as radio cards (04 §5.2).
                          (field.key === service.fulfillment?.field &&
                          field.type === "select" &&
                          stage === "estimate"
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
                                      : { ...previous, [field.key]: pending },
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
                          const linked = changeLinkedChoice(
                            service,
                            values,
                            field.key,
                            value,
                            automaticParents,
                            t,
                          );
                          const next = linked.answers;
                          setAutomaticParents(linked.automatic);
                          setChoiceNotice(linked.noticeMessage);
                          setRaw(
                            retainOrderDetails(
                              visibleAnswers(service, next, stage),
                            ),
                          );
                          if (stage === "estimate") journey?.invalidate();
                          setChanged(true);
                          setError(null);
                          setIssues((current) =>
                            current.filter(
                              (issue) =>
                                issue.path !== field.key &&
                                (!service.fields.some(
                                  (candidate) => candidate.key === issue.path,
                                ) ||
                                  service.fields.some(
                                    (candidate) =>
                                      candidate.key === issue.path &&
                                      matches(
                                        candidate.visible_when,
                                        next,
                                        service.fields,
                                      ),
                                  )),
                            ),
                          );
                          setValid(false);
                          if (!journey || stage === "estimate")
                            setEstimate(null);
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
                    )}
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
                        ? t("dynamicForm.codesDonTCombineWithDiscountsWeUse", {
                            defaultValue:
                              "Codes don’t combine with discounts. We use whichever gives the lower price.",
                          })
                        : t("dynamicForm.oneCodePerOrder", {
                            defaultValue: "One code per order.",
                          })
                    }
                    change={(code) => {
                      setCoupon(code);
                      journey?.invalidate();
                      setChanged(true);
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
            <div className="configuration-actions">
              <button
                className="button"
                ref={continueButton}
                type="submit"
                disabled={uploadPending}
              >
                {busy
                  ? t("dynamicForm.checking", { defaultValue: "Checking…" })
                  : submitLabel}
              </button>
            </div>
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
                      "After payment, your assigned booster can see these selected fields: {{fields}}. Temporary game access is collected separately only for play-on-account work.",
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
          {!previewPath && !onCommit && !simplePackage && (
            <SelectionSummary
              config={config}
              service={service}
              values={values}
              stage={stage}
              fixed={!!variant}
              editableFields={variant?.required_fields}
              compact={liveSummary}
              price={priceView}
              priceDetails={
                liveSummary && (
                  <PriceEstimate
                    estimate={shownEstimate}
                    hasSurcharges={!!service.pricing?.surcharges?.length}
                    state={priceState}
                    message={live.message}
                    retry={retryEstimate}
                  />
                )
              }
              retry={liveSummary ? retryEstimate : undefined}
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
                          defaultValue: "Staff will quote",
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
        <ErrorNotice error={error} hideIssues />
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
          <p role="status">
            {t("dynamicForm.thisOfferingIsCurrentlyUnavailable", {
              defaultValue: "This offering is currently unavailable.",
            })}
          </p>
        )}
      </form>
    </FieldValidation>
  );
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
