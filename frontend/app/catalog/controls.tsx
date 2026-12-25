import { useI18n } from "../i18n/provider";
import "./form-rhythm.css";
import {
  useId,
  useContext,
  useCallback,
  useState,
  type ReactNode,
} from "react";
import {
  FieldValidation,
  type FieldIssue,
  FlaggedLabel,
  fieldError,
  ValidationSummary,
} from "../ui/form-validation";
import { APIError, errorMessage } from "../identity/api";
import { VerificationLink } from "../account/return-path";
import { SelectedValueContext } from "../ui/selected-value-context";
import { Icon } from "../ui/icon";
import { ButtonLabels, ignoreHeldEnter } from "../ui/primitives";
import type { Option, Condition, Field } from "./model";

export function Text({
  name,
  label,
  value,
  change,
  multiline = false,
  type = "text",
  help = "",
  error: localError,
  inputMode,
  step,
  maxLength,
  autoComplete,
  dir,
  placeholder,
  min,
  max,
}: {
  name?: string | undefined;
  label: string;
  value: string;
  change: (value: string) => void;
  multiline?: boolean;
  type?: string;
  help?: ReactNode;
  error?: string | undefined;
  inputMode?: "numeric" | "decimal" | undefined;
  step?: number;
  maxLength?: number;
  autoComplete?: string;
  dir?: "ltr" | "rtl" | "auto" | undefined;
  placeholder?: string;
  /** The range a date field offers. */
  min?: string;
  max?: string;
}) {
  const { t, locale } = useI18n("ui");
  const id = useId();
  const helpID = id + "-help";
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const fieldRef = useCallback(
    (input: HTMLInputElement | HTMLTextAreaElement | null) => {
      if (input && name && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const error = localError || fieldError(validation, name, t, locale);
  const described =
    [help ? helpID : "", error ? id + "-error" : ""]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className="catalog-label">
      <label htmlFor={id}>
        <FlaggedLabel text={label} />
      </label>
      {multiline ? (
        <textarea
          dir={dir}
          ref={fieldRef}
          name={name}
          maxLength={maxLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          id={id}
          value={value}
          onChange={(event) => {
            change(event.target.value);
            if (name) validation?.correct(name);
          }}
          aria-describedby={described}
          aria-invalid={error ? true : undefined}
        />
      ) : (
        <input
          dir={dir}
          ref={fieldRef}
          name={name}
          maxLength={maxLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          id={id}
          type={type}
          inputMode={inputMode}
          step={step}
          min={min}
          max={max}
          value={value}
          onChange={(event) => {
            change(event.target.value);
            if (name) validation?.correct(name);
          }}
          aria-describedby={described}
          aria-invalid={error ? true : undefined}
        />
      )}{" "}
      {help && (
        <span className="quiet" id={helpID}>
          {help}
        </span>
      )}
      {error && (
        <p className="field-error" id={id + "-error"}>
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function NumberInput({
  name,
  label,
  value,
  change,
}: {
  name?: string | undefined;
  label: string;
  value: number;
  change: (value: number) => void;
}) {
  const { t } = useI18n("catalog");
  const [draft, setDraft] = useState({
    value,
    text: Number.isFinite(value) ? String(value) : "",
  });
  if (!Object.is(value, draft.value))
    setDraft({ value, text: Number.isFinite(value) ? String(value) : "" });
  const invalid = !Number.isFinite(value);
  return (
    <Text
      name={name}
      label={label}
      inputMode="numeric"
      value={draft.text}
      error={
        invalid
          ? t("controls.enterAWholeNumberBeforeContinuing", {
              defaultValue: "Enter a whole number before continuing.",
            })
          : undefined
      }
      change={(text) => {
        const parsed =
          /^-?\d+$/.test(text) && Number.isSafeInteger(Number(text))
            ? Number(text)
            : Number.NaN;
        setDraft({ value: parsed, text });
        change(parsed);
      }}
    />
  );
}

export function Check({
  name,
  label,
  value,
  change,
  disabled = false,
  hint,
}: {
  label: string;
  name?: string | undefined;
  value: boolean;
  change: (value: boolean) => void;
  disabled?: boolean;
  hint?: string | undefined;
}) {
  const { t, locale } = useI18n("ui");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const fieldRef = useCallback(
    (input: HTMLInputElement | null) => {
      if (input && name && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const error = fieldError(validation, name, t, locale);
  return (
    <div>
      <label className="catalog-check" htmlFor={id}>
        <input
          ref={fieldRef}
          id={id}
          name={name}
          type="checkbox"
          checked={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [hint ? id + "-hint" : "", error ? id + "-error" : ""]
              .filter(Boolean)
              .join(" ") || undefined
          }
          onChange={(event) => {
            change(event.target.checked);
            if (name) validation?.correct(name);
          }}
        />
        {label}
      </label>
      {hint && (
        <p className="check-hint" id={id + "-hint"}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={id + "-error"}>
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function Select({
  name,
  label,
  value,
  change,
  options,
  disabled = false,
  selectedValueContext = false,
}: {
  name?: string | undefined;
  label: string;
  value: string;
  change: (value: string) => void;
  options: readonly (readonly [string, string])[];
  disabled?: boolean;
  selectedValueContext?: boolean;
}) {
  const { t, locale } = useI18n("ui");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const fieldRef = useCallback(
    (input: HTMLSelectElement | null) => {
      if (input && name && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const error = fieldError(validation, name, t, locale);
  return (
    <div className="catalog-label">
      <label htmlFor={id}>
        <FlaggedLabel text={label} />
      </label>
      <select
        ref={fieldRef}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? id + "-error" : undefined}
        id={id}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          change(event.target.value);
          if (name) validation?.correct(name);
        }}
      >
        {options.map(([key, name]) => (
          <option value={key} key={key}>
            {name}
          </option>
        ))}
      </select>
      {selectedValueContext && (
        <SelectedValueContext selectId={id} value={value} />
      )}
      {error && (
        <p className="field-error" id={id + "-error"}>
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
export function Action({
  name,
  children,
  onClick,
  disabled = false,
  busy,
  busyLabel,
  variant,
  size,
  describedBy,
}: {
  name?: string;
  /** An element that explains why the action is unavailable. */
  describedBy?: string | undefined;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  /** Working: stays focusable (aria-disabled) and ignores presses (#681). */
  busy?: boolean;
  busyLabel?: string;
  /** Secondary unless set: mark only the view's one main action "primary" (DESIGN §6.1). */
  variant?: "primary" | "secondary" | "destructive" | "quiet";
  /** "lg" (52 px) for purchase-step primaries (DESIGN §6.1). */
  size?: "lg";
}) {
  const { t, locale } = useI18n("catalog");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const label =
    typeof children === "string"
      ? children
      : t("controls.configuration", { defaultValue: "Configuration" });
  const fieldRef = useCallback(
    (button: HTMLButtonElement | null) => {
      if (name && register && button) return register({ name, id, label });
    },
    [name, register, id, label],
  );
  const error = fieldError(validation, name, t, locale);
  return (
    <>
      <button
        id={id}
        ref={fieldRef}
        type="button"
        className={`button compact${busy === undefined ? "" : " ui-button"}${variant === "primary" || variant === "destructive" || variant === "quiet" ? "" : " secondary"}`}
        data-variant={
          variant === "destructive" || variant === "quiet" ? variant : undefined
        }
        data-size={size}
        onKeyDown={busy === undefined ? undefined : ignoreHeldEnter}
        onClick={busy ? undefined : onClick}
        disabled={disabled}
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        aria-describedby={
          [describedBy, error && id + "-error"].filter(Boolean).join(" ") ||
          undefined
        }
      >
        {busy === undefined ? (
          children
        ) : (
          <ButtonLabels busy={busy} busyLabel={busyLabel}>
            {children}
          </ButtonLabels>
        )}
      </button>
      {error && (
        <p id={id + "-error"} className="field-error">
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </>
  );
}
export function Issues({
  issues,
  message,
}: {
  issues: readonly FieldIssue[];
  /** The summary's one sentence; the error's own message when it has one. */
  message?: string;
}) {
  const validation = useContext(FieldValidation);
  const { t } = useI18n("catalog");
  return issues.length > 0 ? (
    <div role="alert" className="catalog-issues">
      <p className="catalog-issues-title">
        <Icon name="warning-circle" size="sm" />
        <span>
          {message ??
            t("controls.checkHighlighted", {
              defaultValue: "Check the highlighted details before continuing:",
            })}
        </span>
      </p>
      <ValidationSummary
        issues={issues}
        fields={validation?.fields ?? []}
        focus={validation?.focus}
        autoFocusUnknown={!!validation?.fields}
      />
    </div>
  ) : null;
}
export function ErrorNotice({
  error,
  hideIssues = false,
  message,
}: {
  error: unknown;
  hideIssues?: boolean;
  message?: string | undefined;
}) {
  const validation = useContext(FieldValidation);
  const issues = hideIssues
    ? []
    : validation
      ? validation.issues
      : error instanceof APIError
        ? error.issues
        : [];
  const { t, locale } = useI18n("catalog");
  const text = message ?? errorMessage(error, t, locale);
  // With field issues the summary carries the message once, with its links
  // (§8.1); otherwise the message stands alone.
  return error ? (
    <>
      {issues.length > 0 ? (
        <Issues issues={issues} message={text} />
      ) : (
        // Icon + words, never colour alone (§3.5, §6.6): the same mark as
        // a region error (07 design review).
        <p role="alert" className="error-notice">
          <Icon name="warning-circle" />
          {text}
        </p>
      )}
      <VerificationLink error={error} />
    </>
  ) : null;
}
export function move<T>(items: T[], index: number, direction: number): T[] {
  const result = [...items];
  const target = index + direction;
  const current = result.at(index),
    other = result.at(target);
  if (
    index >= 0 &&
    target >= 0 &&
    current !== undefined &&
    other !== undefined
  ) {
    result.splice(index, 1, other);
    result.splice(target, 1, current);
  }
  return result;
}
export function nextKey(prefix: string, items: { key: string }[]): string {
  let i = 1;
  while (items.some((item) => item.key === `${prefix}_${String(i)}`)) i++;
  return `${prefix}_${String(i)}`;
}
export function Ordering({
  index,
  count,
  change,
  remove,
}: {
  index: number;
  count: number;
  change: (direction: number) => void;
  remove: () => void;
}) {
  const { t } = useI18n("catalog");
  return (
    <div className="catalog-actions">
      <Action
        disabled={index === 0}
        onClick={() => {
          change(-1);
        }}
      >
        {t("controls.moveUp", { defaultValue: "Move up" })}
      </Action>
      <Action
        disabled={index === count - 1}
        onClick={() => {
          change(1);
        }}
      >
        {t("controls.moveDown", { defaultValue: "Move down" })}
      </Action>
      <Action onClick={remove}>
        {t("controls.remove", { defaultValue: "Remove" })}
      </Action>
    </div>
  );
}
export function OptionsEditor({
  path = "options",
  ranks = false,
  options,
  change,
}: {
  path?: string;
  ranks?: boolean;
  options: Option[];
  change: (options: Option[]) => void;
}) {
  const { t, locale } = useI18n("catalog");
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const groupRef = useCallback(
    (group: HTMLDivElement | null) => {
      if (group && register)
        return register({
          name: path,
          id,
          label: t("controls.availableOptions", {
            defaultValue: "Available options",
          }),
        });
    },
    [path, id, register, t],
  );
  const error = fieldError(validation, path, t, locale);
  const update = (i: number, patch: Partial<Option>) => {
    change(
      options.map((option, index) =>
        index === i ? { ...option, ...patch } : option,
      ),
    );
  };
  return (
    <div ref={groupRef} id={id}>
      {ranks && (
        <p className="quiet">
          {t("controls.optionOrderDefinesRankProgressionRepresentEach", {
            defaultValue:
              "Option order defines rank progression. Represent each division as an entry; units are the stars/points needed to cross that interval. An absolute starting value lets customers enter total stars (for example, Honor starts at 25 and spans 25 stars, so customers enter 25–49).",
          })}
        </p>
      )}
      <p className="quiet">
        {t("controls.keysMayMatchLabelsIncludingSpacesAnd", {
          defaultValue:
            "Keys may match labels, including spaces and capital letters. Keep an existing key when changing its label so saved rules and mappings still refer to the same option.",
        })}
      </p>
      {options.map((option, i) => (
        <fieldset className="catalog-item" key={i}>
          <legend>
            {t("controls.optionNumber", {
              defaultValue: "Option {{number}}",
              number: i + 1,
            })}
          </legend>
          <div className="catalog-grid">
            <Text
              name={`${path}.${String(i)}.key`}
              label={t("controls.optionKey", { defaultValue: "Option key" })}
              value={option.key}
              change={(key) => {
                update(i, { key });
              }}
            />
            <Text
              name={`${path}.${String(i)}.label`}
              label={t("controls.optionLabel", {
                defaultValue: "Option label",
              })}
              value={option.label}
              change={(label) => {
                update(i, { label });
              }}
            />
            <NumberInput
              name={`${path}.${String(i)}.units`}
              label={t("controls.maximumRankUnits", {
                defaultValue: "Maximum rank units",
              })}
              value={option.units}
              change={(units) => {
                update(i, { units });
              }}
            />
            {ranks && (
              <Text
                name={`${path}.${String(i)}.unit_start`}
                label={t("controls.absoluteStartingStarsOptional", {
                  defaultValue: "Absolute starting stars (optional)",
                })}
                value={
                  option.unit_start === undefined
                    ? ""
                    : String(option.unit_start)
                }
                change={(value) => {
                  if (value === "") {
                    const rest = { ...option };
                    delete rest.unit_start;
                    change(
                      options.map((item, index) => (index === i ? rest : item)),
                    );
                  } else if (/^\d{1,7}$/.test(value))
                    update(i, { unit_start: Number(value) });
                }}
              />
            )}
          </div>
          <Action
            disabled={
              !option.label.trim() ||
              option.key === option.label ||
              options.some(
                (other, index) => index !== i && other.key === option.label,
              )
            }
            onClick={() => {
              update(i, { key: option.label });
            }}
          >
            {t("controls.useLabelAsOptionKey", {
              defaultValue: "Use label as option key",
            })}
          </Action>
          {options.some(
            (other, index) => index !== i && other.key === option.label,
          ) && (
            <p className="field-error">
              {t("controls.anotherOptionAlreadyUsesThisLabelAs", {
                defaultValue:
                  "Another option already uses this label as its key. Choose a unique value.",
              })}
            </p>
          )}
          <Ordering
            index={i}
            count={options.length}
            change={(direction) => {
              change(move(options, i, direction));
            }}
            remove={() => {
              change(options.filter((_, index) => index !== i));
            }}
          />
        </fieldset>
      ))}
      {error && <p className="field-error">{error}</p>}
      <Action
        disabled={options.length >= 300}
        onClick={() => {
          change([
            ...options,
            {
              key: nextKey("option", options),
              label: t("controls.newOption", { defaultValue: "New option" }),
              units: 0,
            },
          ]);
        }}
      >
        {t("controls.addOption", { defaultValue: "Add option" })}
      </Action>
    </div>
  );
}
export function ConditionEditor({
  path,
  label,
  value,
  change,
  fields,
  depth = 0,
}: {
  label: string;
  path?: string | undefined;
  value: Condition | undefined;
  change: (value: Condition | undefined) => void;
  fields: Field[];
  depth?: number;
}) {
  const { t } = useI18n("catalog");
  const blank = (): Condition => ({
    op: "eq",
    field: fields[0]?.key ?? "",
    values: [""],
    children: [],
  });
  return (
    <fieldset className="catalog-item">
      <legend>{label}</legend>
      <Check
        name={path}
        label={t("controls.enableCondition", {
          defaultValue: "Enable condition",
        })}
        value={!!value}
        change={(enabled) => {
          change(enabled ? blank() : undefined);
        }}
      />
      {value && (
        <>
          <Select
            name={path ? `${path}.op` : undefined}
            label={t("controls.conditionOperator", {
              defaultValue: "Condition operator",
            })}
            value={value.op}
            change={(op) => {
              change(
                op === "all" || op === "any"
                  ? { op, field: "", values: [], children: [blank()] }
                  : {
                      op,
                      field: value.field || fields[0]?.key || "",
                      values: [value.values[0] ?? ""],
                      children: [],
                    },
              );
            }}
            options={[
              ["eq", t("controls.equals", { defaultValue: "Equals" })],
              [
                "in",
                t("controls.isOneOfContainsAny", {
                  defaultValue: "Is one of / contains any",
                }),
              ],
              [
                "gt",
                t("controls.greaterThan", { defaultValue: "Greater than" }),
              ],
              ["gte", t("controls.atLeast", { defaultValue: "At least" })],
              ["lt", t("controls.lessThan", { defaultValue: "Less than" })],
              ["lte", t("controls.atMost", { defaultValue: "At most" })],
              [
                "all",
                t("controls.allConditions", { defaultValue: "All conditions" }),
              ],
              [
                "any",
                t("controls.anyCondition", { defaultValue: "Any condition" }),
              ],
            ]}
          />
          {value.op === "all" || value.op === "any" ? (
            <>
              {value.children.map((child, i) => (
                <ConditionEditor
                  key={i}
                  path={path ? `${path}.children.${String(i)}` : undefined}
                  label={t("controls.conditionNumber", {
                    defaultValue: "Condition {{number}}",
                    number: i + 1,
                  })}
                  value={child}
                  depth={depth + 1}
                  fields={fields}
                  change={(next) => {
                    change({
                      ...value,
                      children: next
                        ? value.children.map((c, index) =>
                            index === i ? next : c,
                          )
                        : value.children.filter((_, index) => index !== i),
                    });
                  }}
                />
              ))}
              <Action
                disabled={depth >= 3 || value.children.length >= 8}
                onClick={() => {
                  change({ ...value, children: [...value.children, blank()] });
                }}
              >
                {t("controls.addCondition", { defaultValue: "Add condition" })}
              </Action>
            </>
          ) : (
            <div className="catalog-grid">
              <Select
                name={path ? `${path}.field` : undefined}
                label={t("controls.conditionField", {
                  defaultValue: "Condition field",
                })}
                value={value.field}
                change={(field) => {
                  change({ ...value, field });
                }}
                options={[
                  [
                    "",
                    t("controls.selectField", { defaultValue: "Select field" }),
                  ],
                  ...fields.map(
                    (field) =>
                      [field.key, `${field.label} (${field.key})`] as const,
                  ),
                ]}
              />
              <div>
                {(value.values.length ? value.values : [""]).map(
                  (entry, index) => (
                    <div key={index}>
                      <Text
                        name={
                          path ? `${path}.values.${String(index)}` : undefined
                        }
                        label={
                          index === 0
                            ? t("controls.conditionValues", {
                                defaultValue: "Condition values",
                              })
                            : t("controls.conditionValueNumber", {
                                defaultValue: "Condition value {{number}}",
                                number: index + 1,
                              })
                        }
                        value={entry}
                        change={(text) => {
                          const values = value.values.length
                            ? value.values
                            : [""];
                          change({
                            ...value,
                            values: values.map((v, i) =>
                              i === index ? text : v,
                            ),
                          });
                        }}
                        help={t(
                          "controls.oneExactOptionValueTrueFalseOrNumber",
                          {
                            defaultValue:
                              "One exact option value, true/false, or number per input. Spaces, case and commas are preserved.",
                          },
                        )}
                      />
                      {value.op === "in" && value.values.length > 1 && (
                        <Action
                          onClick={() => {
                            change({
                              ...value,
                              values: value.values.filter(
                                (_, i) => i !== index,
                              ),
                            });
                          }}
                        >
                          {t("controls.removeConditionValue", {
                            defaultValue: "Remove condition value {{number}}",
                            number: index + 1,
                          })}
                        </Action>
                      )}
                    </div>
                  ),
                )}
                {value.op === "in" && (
                  <Action
                    disabled={value.values.length >= 30}
                    onClick={() => {
                      change({ ...value, values: [...value.values, ""] });
                    }}
                  >
                    {t("controls.addConditionValue", {
                      defaultValue: "Add condition value",
                    })}
                  </Action>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
