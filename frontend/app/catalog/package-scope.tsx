import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { useCallback, useContext, useId, useRef } from "react";
import { Link } from "../portal-router";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { Action, Select } from "./controls";
import { Input } from "./dynamic-form";
import { selectedLabel } from "../experience/selection-summary";
import { formatWinRate, isWinRateField } from "./win-rate";
import {
  optionsFor,
  type Answers,
  type Field,
  type Configuration,
  type Service,
  type Variant,
} from "./model";

/** Catalog units are authored plural ("stars"); a value of exactly one reads
 * "1 star", never "1 stars". Other units are left as authored. */
export function unitFor(value: unknown, unit: string): string {
  const one = typeof value === "number" ? value === 1 : value === "1";
  return one && unit.length > 1 && unit.endsWith("s")
    ? unit.slice(0, -1)
    : unit;
}

export function PackageContents({
  service,
  config,
  variant,
  customHref,
  title,
}: {
  service: Service;
  config: Configuration;
  variant: Variant;
  customHref?: string | undefined;
  /** The heading, when the page names the list differently. */
  title?: string;
}) {
  const { t, i18n, locale } = useI18n("catalog");
  const fields = service.fields.filter((field) =>
    Object.hasOwn(variant.preset_answers ?? {}, field.key),
  );
  const heading =
    title ??
    t("packageScope.includedInThisPackage", {
      defaultValue: "Included in this package",
    });
  return (
    <section className="package-contents" aria-label={heading}>
      <h2 className="game-h3">{heading}</h2>
      {fields.length > 0 && (
        <dl className="package-specifications">
          {fields.map((field) => (
            <div key={field.key}>
              <dt dir="auto" lang="en">
                {field.label}
              </dt>
              <dd dir="auto">
                {field.unit === "stars" &&
                typeof variant.preset_answers?.[field.key] === "string" &&
                variant.preset_answers[field.key] !== ""
                  ? t("packageOverview.stars", {
                      defaultValue: "{{count}} stars",
                      defaultValue_one: "{{count}} star",
                      count: Number(variant.preset_answers[field.key]),
                    })
                  : isWinRateField(field) &&
                      typeof variant.preset_answers?.[field.key] === "string"
                    ? formatWinRate(
                        variant.preset_answers[field.key] as string,
                        t,
                        locale,
                      )
                    : selectedLabel(
                        variant.preset_answers?.[field.key],
                        optionsFor(field, config),
                        t,
                        locale,
                      )}
                {field.unit && field.unit !== "stars" && !isWinRateField(field)
                  ? ` ${unitFor(variant.preset_answers?.[field.key], field.unit)}`
                  : ""}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="package-scope-note">
        {customHref ? (
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="packageScope.customBoostLink"
            defaults="Need something different? <custom>Choose a custom boost</custom>"
            // Not <link>: a void HTML element, so its text would fall outside.
            components={{ custom: <Link to={customHref} /> }}
          />
        ) : (
          t("packageScope.customBoost", {
            defaultValue: "Need something different? Choose a custom boost.",
          })
        )}
      </p>
    </section>
  );
}

export default function PackageScopeEditor({
  service,
  config,
  variant,
  path,
  change,
}: {
  service: Service | undefined;
  config: Configuration;
  variant: Variant;
  path: string;
  change: (patch: Partial<Variant>) => void;
}) {
  const { t } = useI18n("catalog");
  const fields =
    service?.fields.filter((field) => field.stage !== "fulfillment") ?? [];
  const declared = [
    ...Object.keys(variant.preset_answers ?? {}),
    ...variant.required_fields,
    ...(variant.excluded_fields ?? []),
  ];
  const unknown = [
    ...new Set(
      declared.filter((key) => !fields.some((field) => field.key === key)),
    ),
  ];
  const remove = (key: string) => ({
    preset_answers: Object.fromEntries(
      Object.entries(variant.preset_answers ?? {}).filter(
        ([name]) => name !== key,
      ),
    ),
    required_fields: variant.required_fields.filter((name) => name !== key),
    excluded_fields: (variant.excluded_fields ?? []).filter(
      (name) => name !== key,
    ),
  });
  return (
    <fieldset className="catalog-item">
      <legend>
        {t("packageScope.fixedContentsDeliveryInformation", {
          defaultValue: "Fixed contents & delivery information",
        })}
      </legend>
      <p>
        {t("packageScope.setTheOfferSRanksGoalsWinRatePromise", {
          defaultValue:
            "Set the offer's ranks, goals, win-rate promise, heroes and other included preferences here. Collect only customer-specific facts needed for eligibility or delivery. Do not turn a fixed offer back into a custom form.",
        })}
      </p>
      {variant.preset_answers === undefined ? (
        <>
          <p role="status">
            {t("packageScope.thisOlderOfferNeedsAFixedScopeReview", {
              defaultValue:
                "This older offer needs a fixed-scope review before new orders can be accepted. Existing orders keep their agreement.",
            })}
          </p>
          <Action
            name={`${path}.preset_answers`}
            onClick={() => {
              change({ preset_answers: {} });
            }}
          >
            {t("packageScope.defineFixedContents", {
              defaultValue: "Define fixed contents",
            })}
          </Action>
        </>
      ) : (
        <>
          <ScopeIssue
            name={`${path}.preset_answers`}
            label={t("packageScope.fixedContents", {
              defaultValue: "Fixed contents",
            })}
          />
          <ScopeIssue
            name={`${path}.excluded_fields`}
            label={t("packageScope.excludedFields", {
              defaultValue: "Excluded fields",
            })}
          />
          {!service && (
            <p>
              {t("packageScope.chooseAPackageServiceFirst", {
                defaultValue: "Choose a package service first.",
              })}
            </p>
          )}
          {fields.map((field) => {
            const fixed = Object.hasOwn(
              variant.preset_answers ?? {},
              field.key,
            );
            const mode = fixed
              ? "fixed"
              : variant.required_fields.includes(field.key)
                ? "customer"
                : variant.excluded_fields?.includes(field.key)
                  ? "excluded"
                  : "";
            return (
              <section className="catalog-item" key={field.key}>
                <Select
                  name={`${path}.${fixed ? "field_modes" : "preset_answers"}.${field.key}`}
                  label={t("packageScope.fieldSource", {
                    defaultValue: "{{field}} — source",
                    field: field.label,
                  })}
                  value={mode}
                  options={[
                    [
                      "",
                      t("packageScope.chooseHowThisOfferUsesThisField", {
                        defaultValue: "Choose how this offer uses this field",
                      }),
                    ],
                    ...(field.type === "attachment"
                      ? []
                      : ([
                          [
                            "fixed",
                            t("packageScope.fixedPackageValue", {
                              defaultValue: "Fixed package value",
                            }),
                          ],
                          [
                            "customer",
                            t(
                              "packageScope.askCustomerForDeliveryInformation",
                              {
                                defaultValue:
                                  "Ask customer for delivery information",
                              },
                            ),
                          ],
                        ] as const)),
                    [
                      "excluded",
                      t("packageScope.notIncludedInThisOffer", {
                        defaultValue: "Not included in this offer",
                      }),
                    ],
                  ]}
                  change={(next) => {
                    const cleared = remove(field.key);
                    change({
                      ...cleared,
                      ...(next === "fixed"
                        ? {
                            preset_answers: {
                              ...cleared.preset_answers,
                              [field.key]:
                                field.default ??
                                (field.type === "boolean"
                                  ? false
                                  : field.type === "multiselect"
                                    ? []
                                    : ""),
                            },
                          }
                        : next === "customer"
                          ? {
                              required_fields: [
                                ...cleared.required_fields,
                                field.key,
                              ],
                            }
                          : next === "excluded"
                            ? {
                                excluded_fields: [
                                  ...cleared.excluded_fields,
                                  field.key,
                                ],
                              }
                            : {}),
                    });
                  }}
                />
                {fixed && (
                  <FixedValue
                    name={`${path}.preset_answers.${field.key}`}
                    field={field}
                    config={config}
                    value={variant.preset_answers?.[field.key]}
                    change={(value) => {
                      change({
                        preset_answers: {
                          ...variant.preset_answers,
                          [field.key]: value ?? "",
                        },
                      });
                    }}
                  />
                )}
                {mode === "customer" && (
                  <p className="quiet">
                    {t("packageScope.customersMustProvideThisWhenItIs", {
                      defaultValue:
                        "Customers must provide this when it is visible. Package contents and price stay fixed.",
                    })}
                  </p>
                )}
              </section>
            );
          })}
          {unknown.map((key) => (
            <p key={key}>
              {t("packageScope.removedField", {
                defaultValue: "Removed field “{{field}}” is still referenced.",
                field: key,
              })}{" "}
              <Action
                name={`${path}.${Object.hasOwn(variant.preset_answers ?? {}, key) ? "preset_answers" : "excluded_fields"}.${key}`}
                onClick={() => {
                  change(remove(key));
                }}
              >
                {t("packageScope.removeObsolete", {
                  defaultValue: "Remove obsolete field {{field}}",
                  field: key,
                })}
              </Action>
            </p>
          ))}
        </>
      )}
    </fieldset>
  );
}

function ScopeIssue({ name, label }: { name: string; label: string }) {
  const { t, locale } = useI18n("catalog");
  const id = useId();
  const validation = useContext(FieldValidation),
    register = validation?.register;
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      if (node && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const error = fieldError(validation, name, t, locale);
  return (
    <div
      ref={ref}
      id={id}
      tabIndex={-1}
      role="group"
      aria-label={label}
      aria-describedby={error ? `${id}-error` : undefined}
    >
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
function FixedValue({
  name,
  field,
  config,
  value,
  change,
}: {
  name: string;
  field: Field;
  config: Configuration;
  value: Answers[string] | undefined;
  change: (value: Answers[string] | undefined) => void;
}) {
  const { t } = useI18n("catalog");
  const root = useRef<HTMLDivElement>(null);
  const choices = optionsFor(field, config);
  const missing = ["select", "rank", "radio", "multiselect"].includes(
    field.type,
  )
    ? (Array.isArray(value)
        ? value
        : typeof value === "string" && value
          ? [value]
          : []
      ).filter((item) => !choices.some((option) => option.key === item))
    : [];
  return (
    <div ref={root}>
      <Input
        validationName={name}
        field={{
          ...field,
          label: t("packageScope.fixedField", {
            defaultValue: "{{field}} — fixed value",
            field: field.label,
          }),
        }}
        config={config}
        value={value}
        required
        error={undefined}
        change={change}
      />
      {missing.map((item) => (
        <div key={item}>
          <p>
            {t("packageScope.unavailableValue", {
              defaultValue:
                "Unavailable fixed value: {{value}}. This option is no longer in the field’s choices.",
              value: item,
            })}
          </p>
          <Action
            onClick={() => {
              change(
                Array.isArray(value)
                  ? value.filter((current) => current !== item)
                  : "",
              );
              requestAnimationFrame(() => {
                root.current
                  ?.querySelector<HTMLElement>("select, input, button")
                  ?.focus();
              });
            }}
          >
            {t("packageScope.removeUnavailable", {
              defaultValue: "Remove unavailable fixed value {{value}}",
              value: item,
            })}
          </Action>
        </div>
      ))}
    </div>
  );
}
