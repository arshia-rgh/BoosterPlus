import { localizeServerMessage } from "../i18n/server-messages";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import type { Locale } from "../i18n/locale";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { Icon } from "./icon";
import "./primitives.css";
import {
  createContext,
  useContext,
  useId,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "./forms.css";

export interface FieldIssue {
  path: string;
  message: LocalizedText;
}
export interface RegisteredField {
  name: string;
  id: string;
  label: string;
}
export const FieldValidation = createContext<{
  issues: readonly FieldIssue[];
  register: (field: RegisteredField) => () => void;
  correct: (name: string) => void;
  fields?: readonly RegisteredField[];
  focus?: (field: RegisteredField) => void;
} | null>(null);

/**
 * Open every collapsed group around `target`: Disclosures (DESIGN §6.5) and any
 * remaining native details element. A Disclosure is opened through its own trigger
 * (outermost first) so its state and aria-expanded follow; its panel is also
 * unhidden right away so focus can move in this same task instead of after
 * React commits.
 */
export function revealCollapsedAncestors(target: HTMLElement) {
  // Focusing a closed group's own trigger opens it, as focusing a summary element did.
  if (
    target.classList.contains("disclosure-trigger") &&
    target.getAttribute("aria-expanded") === "false"
  )
    target.click();
  const closed: HTMLElement[] = [];
  let ancestor: HTMLElement | null = target.parentElement;
  while (ancestor) {
    if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
    else if (ancestor.classList.contains("disclosure-panel") && ancestor.hidden)
      closed.push(ancestor);
    ancestor = ancestor.parentElement;
  }
  for (const panel of closed.reverse()) {
    const root = panel.parentElement;
    const trigger = root?.querySelector<HTMLButtonElement>(
      ":scope > .disclosure-trigger, :scope > .disclosure-heading > .disclosure-trigger, :scope > .disclosure-head > .disclosure-trigger, :scope > .disclosure-head > .disclosure-heading > .disclosure-trigger",
    );
    if (trigger?.getAttribute("aria-expanded") === "false") trigger.click();
    panel.hidden = false;
  }
}

/** Reveal collapsed groups before moving keyboard focus; keep the control in view. */
export function focusValidationTarget(target: HTMLElement | null) {
  if (!target) return;
  revealCollapsedAncestors(target);
  const control = target.matches("input, select, textarea, button, [tabindex]")
    ? target
    : (target.querySelector<HTMLElement>(
        'input[aria-invalid="true"]:not(:disabled), select[aria-invalid="true"]:not(:disabled), textarea[aria-invalid="true"]:not(:disabled)',
      ) ??
      target.querySelector<HTMLElement>(
        "input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]",
      ));
  (control ?? target).focus({ preventScroll: true });
  if (typeof (control ?? target).scrollIntoView === "function")
    (control ?? target).scrollIntoView({
      block: "center",
      behavior: "instant",
    });
}

export function issueField(path: string, fields: readonly RegisteredField[]) {
  return (
    fields.find((field) => field.name === path) ??
    fields.find((field) => field.name.startsWith(path + ".")) ??
    [...fields]
      .sort((a, b) => b.name.length - a.name.length)
      .find((field) => path.startsWith(field.name + "."))
  );
}

export function useFormValidation(
  issues: readonly FieldIssue[],
  correct: (name: string) => void,
  reveal?: (target: HTMLElement) => void,
  active = true,
) {
  const [fields, setFields] = useState<RegisteredField[]>([]);
  const latestFields = useRef<readonly RegisteredField[]>([]);
  useEffect(() => {
    latestFields.current = fields;
  }, [fields]);
  const register = useCallback((field: RegisteredField) => {
    setFields((old) => [...old.filter((item) => item.id !== field.id), field]);
    return () => {
      setFields((old) => old.filter((item) => item.id !== field.id));
    };
  }, []);
  const focus = (field: RegisteredField) => {
    const target = document.getElementById(field.id);
    if (!target) return;
    reveal?.(target);
    let attempts = 0;
    const afterReveal = () => {
      const current =
        document.getElementById(field.id) ??
        latestFields.current
          .filter((item) => item.name === field.name)
          .map((item) => document.getElementById(item.id))
          .find(Boolean);
      // Router section changes may commit after the first animation frame.
      if (
        (!current ||
          // A collapsed Disclosure is opened by focusValidationTarget itself.
          current.closest("[hidden]:not(.disclosure-panel)") ||
          current.matches(":disabled")) &&
        attempts++ < 12
      ) {
        requestAnimationFrame(afterReveal);
        return;
      }
      focusValidationTarget(current ?? null);
    };
    requestAnimationFrame(afterReveal);
  };
  const fingerprint = JSON.stringify(issues);
  const focused = useRef("");
  const previous = useRef<readonly FieldIssue[]>([]);
  const correcting = useRef(false);
  useEffect(() => {
    const corrected = correcting.current;
    correcting.current = false;
    if (!active) return;
    if (corrected) {
      previous.current = issues;
      focused.current = fingerprint;
      return;
    }
    // A fresh issue array is a new validation attempt even when the wording is
    // unchanged. Registry rerenders must not steal focus while users edit.
    if (previous.current === issues && focused.current === fingerprint) return;
    const onlyCorrected =
      issues.length < previous.current.length &&
      issues.every((issue) =>
        previous.current.some(
          (old) => old.path === issue.path && old.message === issue.message,
        ),
      );
    previous.current = issues;
    if (onlyCorrected) {
      focused.current = fingerprint;
      return;
    }
    const first = issues
      .map((issue) => issueField(issue.path, fields))
      .filter((field): field is RegisteredField => !!field)
      .sort((a, b) => {
        const left = document.getElementById(a.id),
          right = document.getElementById(b.id);
        if (!left || !right) return 0;
        return left.compareDocumentPosition(right) &
          Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1;
      })
      .at(0);
    if (first || issues.length === 0) focused.current = fingerprint;
    if (first) focus(first);
  });
  return {
    issues,
    correct(name: string) {
      // Nothing to clear: marked as a correction, this edit would keep the
      // next failed submit from moving the focus.
      if (
        !issues.some(
          ({ path }) =>
            path === name ||
            path.startsWith(name + ".") ||
            name.startsWith(path + "."),
        )
      )
        return;
      correcting.current = true;
      correct(name);
    },
    register,
    fields: fields,
    focus,
  };
}

/** Resolve field errors at render time so an existing error follows the form locale. */
export function fieldIssueMessage(
  message: LocalizedText,
  t: Translator,
  locale: Locale,
): string {
  return typeof message === "string"
    ? localizeServerMessage(message, t, locale)
    : resolveLocalizedText(message, t, locale);
}

export function fieldError(
  validation: React.ContextType<typeof FieldValidation>,
  name: string | undefined,
  t: Translator = createTranslator(),
  locale: Locale = "en",
) {
  if (!validation || !name) return undefined;
  return (
    validation.issues
      .filter(
        (issue) =>
          issue.path === name ||
          (validation.fields &&
            issueField(issue.path, validation.fields)?.name === name),
      )
      .map((issue) => fieldIssueMessage(issue.message, t, locale))
      .join(" ") || undefined
  );
}

/** A real label, persistent help and error association for a single text control. */
/**
 * Shows a trailing required/optional flag without changing the accessible
 * name. One convention per form (DESIGN §6.3): only "(optional)" is shown;
 * "(required)" stays in the name for assistive technology but is not drawn.
 * The words can be staff-authored (intake questions), so they are isolated: an
 * English question keeps its mark at its own end on an Arabic page (#617).
 */
export function FlaggedLabel({ text }: { text: string }) {
  const { t } = useI18n("ui");
  const labels = [
    {
      name: "required",
      label: t("ui:formValidation.required", { defaultValue: "required" }),
    },
    {
      name: "optional",
      label: t("ui:formValidation.optional", { defaultValue: "optional" }),
    },
  ];
  const flag = labels
    .flatMap((entry) =>
      [...new Set([entry.label, entry.name])].flatMap((label) => [
        { ...entry, suffix: `(${label})` },
        { ...entry, suffix: `（${label}）` },
      ]),
    )
    .find((entry) => text.endsWith(entry.suffix));
  if (!flag) return <bdi>{text}</bdi>;
  return (
    <>
      <bdi>{text.slice(0, -flag.suffix.length).trimEnd()}</bdi>{" "}
      <span className="field-flag" data-flag={flag.name}>
        ({flag.label})
      </span>
    </>
  );
}

export function TextField({
  name,
  label,
  type = "text",
  required = true,
  autoComplete = "off",
  maxLength = 254,
  inputMode,
  pattern,
  help,
  defaultValue,
  missing,
  placeholder,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
  maxLength?: number;
  inputMode?: "numeric" | "text" | "decimal";
  pattern?: string;
  help?: ReactNode;
  defaultValue?: string | undefined;
  /** The inline message when the field is left empty ("Enter your email address"). */
  missing?: string;
  /** An example value (the sign-in boards); never instead of the label. */
  placeholder?: string | undefined;
}) {
  const { t, locale } = useI18n("ui");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const fieldRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const error = fieldError(validation, name, t, locale);
  const described =
    [help ? `${id}-help` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="ui-field">
      <label htmlFor={id}>
        <FlaggedLabel text={label} />
      </label>
      <input
        ref={fieldRef}
        id={id}
        name={name}
        defaultValue={defaultValue}
        type={type}
        required={required}
        autoComplete={autoComplete}
        maxLength={maxLength}
        inputMode={inputMode}
        pattern={pattern}
        placeholder={placeholder}
        data-missing={missing}
        aria-invalid={error ? true : undefined}
        aria-describedby={described}
        onChange={() => {
          validation?.correct(name);
        }}
      />
      {help && (
        <p className="ui-field-help" id={`${id}-help`}>
          {help}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <Icon name="warning-circle" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function ValidationSummary({
  issues,
  fields,
  focus,
  autoFocusUnknown = false,
}: {
  issues: readonly FieldIssue[];
  fields: readonly RegisteredField[];
  focus?: ((field: RegisteredField) => void) | undefined;
  autoFocusUnknown?: boolean;
}) {
  const { t, locale } = useI18n("ui");
  const summary = useRef<HTMLUListElement>(null);
  const previousIssues = useRef<readonly FieldIssue[]>([]);
  useEffect(() => {
    const old = previousIssues.current;
    if (
      !autoFocusUnknown ||
      !issues.length ||
      old === issues ||
      issues.length < old.length ||
      issues.some((issue) => issueField(issue.path, fields))
    ) {
      previousIssues.current = issues;
      return;
    }
    // Registry changes can cancel a pending frame while an editor reopens.
    // Mark this attempt focused only once focus actually runs.
    const frame = requestAnimationFrame(() => {
      previousIssues.current = issues;
      focusValidationTarget(summary.current);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [issues, fields, autoFocusUnknown]);
  if (!issues.length) return null;
  return (
    <ul
      ref={summary}
      tabIndex={-1}
      className="ui-validation-summary"
      aria-label={t("formValidation.fieldsToCheck", {
        defaultValue: "Fields to check",
      })}
    >
      {issues.map((issue, index) => {
        const field = issueField(issue.path, fields);
        return (
          <li key={`${issue.path}:${String(index)}`}>
            {field ? (
              <a
                href={`#${field.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  if (focus) focus(field);
                  else focusValidationTarget(document.getElementById(field.id));
                }}
              >
                {field.label.replace(/[.。]$/u, "")}:{" "}
                {fieldIssueMessage(issue.message, t, locale)}
              </a>
            ) : (
              fieldIssueMessage(issue.message, t, locale)
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Read native constraints without showing a transient browser tooltip. */
export function nativeFieldIssues(
  form: HTMLFormElement,
  t: Translator = createTranslator(),
  defer = false,
): FieldIssue[] {
  const copy = defer ? localizedText : t;
  return Array.from(form.elements).flatMap((element) => {
    if (
      !(
        element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement
      ) ||
      !element.willValidate ||
      element.validity.valid
    )
      return [];
    const message = element.validity.valueMissing
      ? (element.dataset.missing ??
        (element instanceof HTMLInputElement && element.type === "checkbox"
          ? copy("ui:formValidation.confirm", {
              defaultValue: "Confirm this before continuing.",
            })
          : copy("ui:formValidation.complete", {
              defaultValue: "Complete this field.",
            })))
      : element.validity.typeMismatch
        ? copy("ui:formValidation.email", {
            defaultValue: "Enter a valid email address.",
          })
        : element.validity.patternMismatch
          ? element.inputMode === "numeric"
            ? copy("ui:formValidation.code", {
                defaultValue:
                  "Enter the complete verification code using numbers only.",
              })
            : copy("ui:formValidation.format", {
                defaultValue: "Use the requested format.",
              })
          : element.validity.customError
            ? element.validationMessage
            : element.validity.tooLong
              ? copy("ui:formValidation.tooLong", {
                  defaultValue: "Shorten this value before continuing.",
                })
              : element.validity.tooShort
                ? copy("ui:formValidation.tooShort", {
                    defaultValue: "Enter the complete value before continuing.",
                  })
                : element instanceof HTMLInputElement &&
                    element.validity.rangeUnderflow
                  ? copy("ui:formValidation.minimum", {
                      defaultValue: "Enter a value of at least {{minimum}}.",
                      minimum: element.min,
                    })
                  : element instanceof HTMLInputElement &&
                      element.validity.rangeOverflow
                    ? copy("ui:formValidation.maximum", {
                        defaultValue:
                          "Enter a value no greater than {{maximum}}.",
                        maximum: element.max,
                      })
                    : copy("ui:formValidation.validValue", {
                        defaultValue: "Enter a valid value.",
                      });
    return [{ path: element.name || element.id, message }];
  });
}

/** Required confirmations participate in the same inline feedback as text fields. */
export function Confirmation({
  name,
  disabled = false,
  missing,
  children,
}: {
  name?: string;
  disabled?: boolean;
  /** Said when it isn't ticked. */
  missing?: string;
  children: ReactNode;
}) {
  const id = useId();
  const { t, locale } = useI18n("ui");
  const fieldName = name ?? `confirmation-${id}`;
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const ref = useCallback(
    (node: HTMLInputElement | null) => {
      if (node && register)
        return register({
          name: fieldName,
          id,
          label: t("ui:formValidation.confirmation", {
            defaultValue: "Confirmation",
          }),
        });
    },
    [register, fieldName, id, t],
  );
  const error = fieldError(validation, fieldName, t, locale);
  return (
    <div className="ui-confirmation">
      <label className="check">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          name={fieldName}
          disabled={disabled}
          required
          data-missing={missing}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={() => validation?.correct(fieldName)}
        />
        <span>{children}</span>
      </label>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
