import type { FieldIssue } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import {
  Action,
  ConditionEditor,
  NumberInput,
  Ordering,
  Select,
  Text,
  move,
  nextKey,
} from "./controls";
import { Input } from "./dynamic-form";
import MoneyInput, { formatRuleAmount } from "./money-input";
import PricingPreview, { type PricingPreviewContext } from "./pricing-preview";
import SurchargeEditor from "./surcharge-editor";
import { useContext, useState } from "react";
import { FieldValidation } from "../ui/form-validation";
import { isWinRateField } from "./win-rate";
import {
  changeLinkedChoice,
  linkedChoiceState,
  restoredAutomaticParents,
} from "./linked-choices";
import {
  matches,
  visibleAnswers,
  type Configuration,
  type PriceCase,
  type PricePlan,
  type PriceRule,
  type Service,
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";

function displayableRate(value: string) {
  const [whole = "", fraction, ...extra] = value.split(".");
  return (
    /^-?\d{1,12}$/.test(whole) &&
    extra.length === 0 &&
    (fraction === undefined || /^\d{1,6}$/.test(fraction))
  );
}

export function PricingEditor({
  path = "",
  service,
  config,
  change,
  preview,
  onIssues,
}: {
  path?: string;
  service: Service;
  config: Configuration;
  change: (patch: Partial<Service>) => void;
  preview?: PricingPreviewContext;
  onIssues?: (issues: FieldIssue[]) => void;
}) {
  const { t, locale, formatNumber } = useI18n("catalogAdmin");
  const validation = useContext(FieldValidation);
  const [caseParents, setCaseParents] = useState(
    new Map<string, ReadonlySet<string>>(),
  );
  const plan = service.pricing;
  const update = (patch: Partial<PricePlan>) => {
    if (plan) change({ pricing: { ...plan, ...patch } });
  };
  const fields = service.fields.filter((f) => f.stage === "estimate");
  const choices = (
    types: string[],
    reference?: string,
    exclude?: string,
  ): [string, string][] => [
    ["", t("pricingEditor.chooseField", { defaultValue: "Choose field" })],
    ...fields
      .filter(
        (f) =>
          types.includes(f.type) &&
          !isWinRateField(f) &&
          f.key !== exclude &&
          (reference === undefined || f.reference === reference),
      )
      .map((f) => [f.key, f.label] as [string, string]),
  ];
  return (
    <section className="catalog-item">
      <h3>
        {t("pricingEditor.priceEstimates", { defaultValue: "Price estimates" })}
      </h3>
      <p>
        {t("pricingEditor.customOrdersAlwaysNeedAnAdministratorSFinal", {
          defaultValue:
            "Custom orders always need an administrator’s final quote. Price rules and saved examples are published together with the form.",
        })}
      </p>
      <Select
        name={`${path}.evaluator`}
        label={t("pricingEditor.priceEvaluator", {
          defaultValue: "Price evaluator",
        })}
        value={service.evaluator}
        change={(evaluator) => {
          change({
            evaluator,
            pricing:
              evaluator === "pricing-v1"
                ? {
                    currency: "",
                    base_minor: "",
                    minimum_minor: "1",
                    maximum_minor: "",
                    rules: [],
                    cases: [],
                  }
                : undefined,
          });
        }}
        options={[
          [
            "manual-review-v1",
            t("pricingEditor.manualReviewOnly", {
              defaultValue: "Manual review only",
            }),
          ],
          [
            "pricing-v1",
            t("pricingEditor.calculateEstimate", {
              defaultValue: "Calculate estimate",
            }),
          ],
        ]}
      />
      {plan && (
        <>
          <div className="catalog-grid">
            <Select
              name={`${path}.pricing.currency`}
              label={t("pricingEditor.estimateCurrency", {
                defaultValue: "Estimate currency",
              })}
              value={plan.currency}
              change={(currency) => {
                update({ currency });
              }}
              options={[
                [
                  "",
                  t("pricingEditor.selectCurrency", {
                    defaultValue: "Select currency",
                  }),
                ],
                ["USD", "USD"],
                ["EUR", "EUR"],
                ["GBP", "GBP"],
              ]}
            />
            <MoneyInput
              currency={plan.currency}
              name={`${path}.pricing.base_minor`}
              label={t("pricingEditor.basePrice", {
                defaultValue: "Base price",
              })}
              value={plan.base_minor}
              change={(base_minor) => {
                update({ base_minor });
              }}
            />
            <MoneyInput
              currency={plan.currency}
              precision={2}
              name={`${path}.pricing.minimum_minor`}
              label={t("pricingEditor.minimumEstimate", {
                defaultValue: "Minimum estimate",
              })}
              value={plan.minimum_minor}
              change={(minimum_minor) => {
                update({ minimum_minor });
              }}
            />
            <MoneyInput
              currency={plan.currency}
              precision={2}
              name={`${path}.pricing.maximum_minor`}
              label={t("pricingEditor.maximumEstimate", {
                defaultValue: "Maximum estimate",
              })}
              value={plan.maximum_minor}
              change={(maximum_minor) => {
                update({ maximum_minor });
              }}
            />
          </div>
          <p className="quiet">
            {t("pricingEditor.startWithTheBasePriceThenApply", {
              defaultValue:
                "Start with the base price, then apply these rules in order. The limits apply to the result, and the total rounds once to cents. Changing currency changes its label, not the numeric prices; review every amount.",
            })}
          </p>
          {plan.rules.map((rule, i) => {
            const patch = (value: Partial<PriceRule>) => {
              update({
                rules: plan.rules.map((r, j) =>
                  i === j ? { ...r, ...value } : r,
                ),
              });
            };
            const ranks =
              config.references.find(
                (r) =>
                  r.key === fields.find((f) => f.key === rule.from)?.reference,
              )?.options ?? [];
            return (
              <Disclosure
                className="catalog-disclosure"
                data-price-rule={i}
                key={i}
                summary={
                  <>
                    {rule.label} ·{" "}
                    {t(`pricingEditor.kind.${rule.kind}`, {
                      defaultValue: rule.kind,
                    })}
                  </>
                }
              >
                <div className="catalog-disclosure-body">
                  <p className="quiet">
                    {rule.kind === "fixed"
                      ? t("pricingEditor.addAmount", {
                          defaultValue: "Add {{amount}}",
                          amount: formatRuleAmount(
                            rule.value,
                            plan.currency,
                            locale,
                          ),
                        })
                      : rule.kind === "per_unit"
                        ? t("pricingEditor.addPerUnit", {
                            defaultValue:
                              "Add {{amount}} for each unit of {{field}}",
                            amount: formatRuleAmount(
                              rule.value,
                              plan.currency,
                              locale,
                            ),
                            field:
                              fields.find((f) => f.key === rule.field)?.label ??
                              t("pricingEditor.selectedQuantity", {
                                defaultValue: "the selected quantity",
                              }),
                          })
                        : rule.kind === "percentage"
                          ? t("pricingEditor.adjustPercent", {
                              defaultValue:
                                "Adjust the running subtotal by {{percent}}",
                              percent: displayableRate(rule.value)
                                ? formatNumber(Number(rule.value) / 100, {
                                    style: "percent",
                                    maximumFractionDigits: 6,
                                  })
                                : rule.value + "%",
                            })
                          : rule.kind === "multiplier"
                            ? t("pricingEditor.multiplyAmount", {
                                defaultValue:
                                  "Multiply the running subtotal by {{multiplier}}",
                                multiplier: displayableRate(rule.value)
                                  ? formatNumber(Number(rule.value), {
                                      maximumFractionDigits: 6,
                                    })
                                  : rule.value,
                              })
                            : rule.kind === "rank_interval"
                              ? t(
                                  "pricingEditor.addTheConfiguredPricesForTheRanks",
                                  {
                                    defaultValue:
                                      "Add the configured prices for the ranks crossed, including partial progress where configured.",
                                  },
                                )
                              : rule.kind === "numeric_bands"
                                ? t("pricingEditor.addBandPrices", {
                                    defaultValue:
                                      "Add the price per point for every point climbed, band by band.",
                                  })
                                : t(
                                    "pricingEditor.stopTheAutomaticEstimateAndAskFor",
                                    {
                                      defaultValue:
                                        "Stop the automatic estimate and ask for a staff quote when this condition matches.",
                                    },
                                  )}
                  </p>
                  <Text
                    name={`${path}.pricing.rules.${String(i)}.key`}
                    label={t("pricingEditor.pricingRuleKey", {
                      defaultValue: "Pricing rule key",
                    })}
                    value={rule.key}
                    change={(key) => {
                      patch({ key });
                    }}
                  />
                  <Text
                    name={`${path}.pricing.rules.${String(i)}.label`}
                    label={t("pricingEditor.priceBreakdownLabel", {
                      defaultValue: "Price breakdown label",
                    })}
                    value={rule.label}
                    change={(label) => {
                      patch({ label });
                    }}
                  />
                  <Select
                    name={`${path}.pricing.rules.${String(i)}.kind`}
                    label={t("pricingEditor.priceOperation", {
                      defaultValue: "Price operation",
                    })}
                    value={rule.kind}
                    change={(kind) => {
                      patch({
                        kind,
                        value: "",
                        field: "",
                        from: "",
                        to: "",
                        from_units: "",
                        to_units: "",
                        intervals: [],
                        bands: kind === "numeric_bands" ? [] : undefined,
                      });
                    }}
                    options={[
                      [
                        "fixed",
                        t("pricingEditor.fixedSurcharge", {
                          defaultValue: "Fixed surcharge",
                        }),
                      ],
                      [
                        "per_unit",
                        t("pricingEditor.perUnit", {
                          defaultValue: "Per unit",
                        }),
                      ],
                      [
                        "percentage",
                        t("pricingEditor.percentageAdjustment", {
                          defaultValue: "Percentage adjustment",
                        }),
                      ],
                      [
                        "multiplier",
                        t("pricingEditor.multiplySubtotal", {
                          defaultValue: "Multiply subtotal",
                        }),
                      ],
                      [
                        "rank_interval",
                        t("pricingEditor.rankIntervalSum", {
                          defaultValue: "Rank interval sum",
                        }),
                      ],
                      [
                        "numeric_bands",
                        t("pricingEditor.numberBandSum", {
                          defaultValue: "Number climb, priced by band",
                        }),
                      ],
                      [
                        "manual_review",
                        t("pricingEditor.requireManualReview", {
                          defaultValue: "Require manual review",
                        }),
                      ],
                    ]}
                  />
                  {["fixed", "per_unit"].includes(rule.kind) && (
                    <MoneyInput
                      currency={plan.currency}
                      name={`${path}.pricing.rules.${String(i)}.value`}
                      label={
                        rule.kind === "fixed"
                          ? t("pricingEditor.amountToAdd", {
                              defaultValue: "Amount to add",
                            })
                          : t("pricingEditor.pricePerUnit", {
                              defaultValue: "Price per unit",
                            })
                      }
                      value={rule.value}
                      change={(value) => {
                        patch({ value });
                      }}
                    />
                  )}
                  {["percentage", "multiplier"].includes(rule.kind) && (
                    <Text
                      name={`${path}.pricing.rules.${String(i)}.value`}
                      label={t("pricingEditor.operationValue", {
                        defaultValue: "Operation value",
                      })}
                      value={rule.value}
                      change={(value) => {
                        patch({ value });
                      }}
                      help={
                        rule.kind === "percentage"
                          ? t("pricingEditor.percentFrom100To10000", {
                              defaultValue: "Percent, from −100 to 10,000.",
                            })
                          : rule.kind === "multiplier"
                            ? t("pricingEditor.positiveFactorAtMost100", {
                                defaultValue: "Positive factor, at most 100.",
                              })
                            : t(
                                "pricingEditor.exactNonnegativeAmountInMinorUnits",
                                {
                                  defaultValue:
                                    "Exact nonnegative amount in minor units.",
                                },
                              )
                      }
                    />
                  )}
                  {rule.kind === "per_unit" && (
                    <Select
                      name={`${path}.pricing.rules.${String(i)}.field`}
                      label={t("pricingEditor.quantityField", {
                        defaultValue: "Quantity field",
                      })}
                      value={rule.field}
                      change={(field) => {
                        patch({ field });
                      }}
                      options={choices(["integer", "decimal"])}
                    />
                  )}
                  {rule.kind === "rank_interval" && (
                    <>
                      <Select
                        name={`${path}.pricing.rules.${String(i)}.from`}
                        label={t("pricingEditor.priceStartingRankField", {
                          defaultValue: "Price starting rank field",
                        })}
                        value={rule.from}
                        change={(from) => {
                          patch({ from, to: "", intervals: [] });
                        }}
                        options={choices(["rank"])}
                      />
                      <Select
                        name={`${path}.pricing.rules.${String(i)}.to`}
                        label={t("pricingEditor.priceTargetRankField", {
                          defaultValue: "Price target rank field",
                        })}
                        value={rule.to}
                        change={(to) => {
                          patch({ to });
                        }}
                        options={choices(
                          ["rank"],
                          fields.find((field) => field.key === rule.from)
                            ?.reference ?? "",
                          rule.from,
                        )}
                      />
                      <Select
                        name={`${path}.pricing.rules.${String(i)}.from_units`}
                        label={t("pricingEditor.priceStartingUnitsField", {
                          defaultValue: "Price starting units field",
                        })}
                        value={rule.from_units}
                        change={(from_units) => {
                          patch({ from_units });
                        }}
                        options={choices(["integer"], undefined, rule.to_units)}
                      />
                      <Select
                        name={`${path}.pricing.rules.${String(i)}.to_units`}
                        label={t("pricingEditor.priceTargetUnitsField", {
                          defaultValue: "Price target units field",
                        })}
                        value={rule.to_units}
                        change={(to_units) => {
                          patch({ to_units });
                        }}
                        options={choices(
                          ["integer"],
                          undefined,
                          rule.from_units,
                        )}
                      />
                      <p>
                        {t("pricingEditor.enterTheFullPriceToAdvanceThrough", {
                          defaultValue:
                            "Enter the full price to advance through each rank. With unit fields, the server prorates partial ranks using the catalog’s unit bounds.",
                        })}
                      </p>
                      {rule.intervals.map(
                        (interval, index) =>
                          (!ranks.some((rank) => rank.key === interval.rank) ||
                            rule.intervals.findIndex(
                              (value) => value.rank === interval.rank,
                            ) !== index) && (
                            <div key={index}>
                              <p>
                                {t("pricingEditor.unavailableInterval", {
                                  defaultValue:
                                    "Unavailable or duplicate interval: {{rank}}. Remove it and set the price on the current rank below.",
                                  rank: interval.rank,
                                })}
                              </p>
                              <Action
                                name={`${path}.pricing.rules.${String(i)}.intervals.${String(index)}.rank`}
                                onClick={() => {
                                  patch({
                                    intervals: rule.intervals.filter(
                                      (_, j) => j !== index,
                                    ),
                                  });
                                }}
                              >
                                {t(
                                  "pricingEditor.removeInvalidIntervalNumber",
                                  {
                                    defaultValue:
                                      "Remove invalid interval {{number}}",
                                    number: index + 1,
                                  },
                                )}
                              </Action>
                            </div>
                          ),
                      )}
                      {ranks.map((rank, rankIndex) => (
                        <MoneyInput
                          currency={plan.currency}
                          name={`${path}.pricing.rules.${String(i)}.${rule.intervals.some((r) => r.rank === rank.key) ? `intervals.${String(rule.intervals.findIndex((r) => r.rank === rank.key))}.amount_minor` : `missing_intervals.${String(rankIndex)}`}`}
                          key={rank.key}
                          label={t("pricingEditor.rankIntervalPrice", {
                            defaultValue: "{{rank}} interval price",
                            rank: rank.label,
                          })}
                          value={
                            rule.intervals.find((r) => r.rank === rank.key)
                              ?.amount_minor ?? ""
                          }
                          change={(amount_minor) => {
                            patch({
                              intervals: [
                                ...rule.intervals.filter(
                                  (r) => r.rank !== rank.key,
                                ),
                                { rank: rank.key, amount_minor },
                              ],
                            });
                          }}
                        />
                      ))}
                    </>
                  )}
                  {rule.kind === "numeric_bands" && (
                    <BandEditor
                      path={`${path}.pricing.rules.${String(i)}`}
                      rule={rule}
                      currency={plan.currency}
                      choices={choices}
                      patch={patch}
                    />
                  )}
                  <ConditionEditor
                    path={`${path}.pricing.rules.${String(i)}.when`}
                    label={t("pricingEditor.applyPriceOperationWhen", {
                      defaultValue: "Apply price operation when",
                    })}
                    fields={fields}
                    value={rule.when}
                    change={(when) => {
                      patch({ when });
                    }}
                  />
                  <Ordering
                    index={i}
                    count={plan.rules.length}
                    change={(direction) => {
                      update({ rules: move(plan.rules, i, direction) });
                    }}
                    remove={() => {
                      update({ rules: plan.rules.filter((_, j) => i !== j) });
                    }}
                  />
                </div>
              </Disclosure>
            );
          })}
          <Action
            disabled={plan.rules.length >= 40}
            onClick={() => {
              update({
                rules: [
                  ...plan.rules,
                  {
                    key: nextKey("price", plan.rules),
                    label: t("pricingEditor.newAdjustment", {
                      defaultValue: "New adjustment",
                    }),
                    kind: "fixed",
                    value: "",
                    field: "",
                    from: "",
                    to: "",
                    from_units: "",
                    to_units: "",
                    intervals: [],
                  },
                ],
              });
            }}
          >
            {t("pricingEditor.addPriceOperation", {
              defaultValue: "Add price operation",
            })}
          </Action>
          <SurchargeEditor
            path={`${path}.pricing.surcharges`}
            service={service}
            change={(surcharges) => {
              update({ surcharges });
            }}
          />
          <h4>
            {t("pricingEditor.savedPriceExamples", {
              defaultValue: "Saved price examples",
            })}
          </h4>
          <p>
            {t("pricingEditor.useSyntheticSelectionsOnlySetTheExpected", {
              defaultValue:
                "Use synthetic selections only. Set the expected result yourself; publication checks every example against the current form and rules.",
            })}
          </p>
          {plan.cases.map((example, i) => {
            const patch = (value: Partial<PriceCase>) => {
              update({
                cases: plan.cases.map((e, j) =>
                  j === i ? { ...e, ...value } : e,
                ),
              });
            };
            const values = visibleAnswers(service, example.answers, "estimate");
            const parents =
              caseParents.get(example.key) ??
              restoredAutomaticParents(service, values);
            return (
              <Disclosure
                key={i}
                className="catalog-disclosure"
                data-price-case={i}
                summary={example.key}
              >
                <div className="catalog-disclosure-body">
                  <Text
                    name={`${path}.pricing.cases.${String(i)}.key`}
                    label={t("pricingEditor.exampleKey", {
                      defaultValue: "Example key",
                    })}
                    value={example.key}
                    change={(key) => {
                      patch({ key });
                    }}
                  />
                  <Select
                    name={`${path}.pricing.cases.${String(i)}.outcome`}
                    label={t("pricingEditor.expectedPricingOutcome", {
                      defaultValue: "Expected pricing outcome",
                    })}
                    value={example.outcome}
                    change={(outcome) => {
                      patch({ outcome, amount_minor: "" });
                    }}
                    options={[
                      [
                        "estimated",
                        t("pricingEditor.estimatedPrice", {
                          defaultValue: "Estimated price",
                        }),
                      ],
                      [
                        "manual_review",
                        t("pricingEditor.manualReview", {
                          defaultValue: "Manual review",
                        }),
                      ],
                    ]}
                  />
                  {example.outcome === "estimated" && (
                    <MoneyInput
                      currency={plan.currency}
                      precision={2}
                      name={`${path}.pricing.cases.${String(i)}.amount_minor`}
                      label={t("pricingEditor.expectedTotal", {
                        defaultValue: "Expected total",
                      })}
                      value={example.amount_minor}
                      change={(amount_minor) => {
                        patch({ amount_minor });
                      }}
                    />
                  )}
                  {fields
                    .filter((f) =>
                      matches(f.visible_when, values, service.fields),
                    )
                    .map((field) => (
                      <Input
                        key={field.key}
                        validationName={`${path}.pricing.cases.${String(i)}.answers.${field.key}`}
                        field={field}
                        config={config}
                        value={values[field.key]}
                        required={field.required}
                        error={undefined}
                        choiceState={linkedChoiceState(
                          service,
                          config,
                          field,
                          values,
                          parents,
                          t,
                        )}
                        change={(value) => {
                          validation?.correct(
                            `${path}.pricing.cases.${String(i)}.answers.${field.key}`,
                          );
                          const next = changeLinkedChoice(
                            service,
                            values,
                            field.key,
                            value,
                            parents,
                            t,
                          );
                          setCaseParents((old) =>
                            new Map(old).set(example.key, next.automatic),
                          );
                          patch({
                            answers: visibleAnswers(
                              service,
                              next.answers,
                              "estimate",
                            ),
                          });
                        }}
                      />
                    ))}
                  {preview && (
                    <PricingPreview
                      path={`${path}.pricing.cases.${String(i)}`}
                      onIssues={onIssues}
                      context={preview}
                      config={config}
                      service={service}
                      example={example}
                    />
                  )}
                  <Action
                    onClick={() => {
                      update({ cases: plan.cases.filter((_, j) => i !== j) });
                    }}
                  >
                    {t("pricingEditor.removeExample", {
                      defaultValue: "Remove example",
                    })}
                  </Action>
                </div>
              </Disclosure>
            );
          })}
          <Action
            name={`${path}.pricing.cases`}
            disabled={plan.cases.length >= 30}
            onClick={() => {
              update({
                cases: [
                  ...plan.cases,
                  {
                    key: nextKey("example", plan.cases),
                    answers: {},
                    outcome: "estimated",
                    amount_minor: "",
                  },
                ],
              });
            }}
          >
            {t("pricingEditor.addPriceExample", {
              defaultValue: "Add price example",
            })}
          </Action>
        </>
      )}
    </section>
  );
}

/**
 * Bands price each point of a number climb (card #458). Each band starts
 * where the one before it ends; the server rejects gaps and overlaps.
 */
function BandEditor({
  path,
  rule,
  currency,
  choices,
  patch,
}: {
  path: string;
  rule: PriceRule;
  currency: string;
  choices: (
    types: string[],
    reference?: string,
    exclude?: string,
  ) => [string, string][];
  patch: (value: Partial<PriceRule>) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const bands = rule.bands ?? [];
  const setBand = (index: number, value: Partial<(typeof bands)[number]>) => {
    patch({
      bands: bands.map((band, j) =>
        j === index ? { ...band, ...value } : band,
      ),
    });
  };
  return (
    <>
      <div className="catalog-grid">
        <Select
          name={`${path}.from`}
          label={t("pricingEditor.priceStartingNumberField", {
            defaultValue: "Starting number field",
          })}
          value={rule.from}
          change={(from) => {
            patch({ from });
          }}
          options={choices(["integer"], undefined, rule.to)}
        />
        <Select
          name={`${path}.to`}
          label={t("pricingEditor.priceTargetNumberField", {
            defaultValue: "Target number field",
          })}
          value={rule.to}
          change={(to) => {
            patch({ to });
          }}
          options={choices(["integer"], undefined, rule.from)}
        />
      </div>
      <p>
        {t("pricingEditor.bandHelp", {
          defaultValue:
            "A band covers its start up to, not including, its end. Start each band where the one before it ends, and cover every number customers can choose.",
        })}
      </p>
      {bands.map((band, index) => (
        <fieldset className="catalog-item" key={index}>
          <legend>
            {t("pricingEditor.bandNumber", {
              defaultValue: "Band {{number}}",
              number: index + 1,
            })}
          </legend>
          <div className="catalog-grid">
            <NumberInput
              name={`${path}.bands.${String(index)}.from`}
              label={t("pricingEditor.bandStart", {
                defaultValue: "Band start",
              })}
              value={band.from}
              change={(from) => {
                setBand(index, { from });
              }}
            />
            <NumberInput
              name={`${path}.bands.${String(index)}.to`}
              label={t("pricingEditor.bandEnd", { defaultValue: "Band end" })}
              value={band.to}
              change={(to) => {
                setBand(index, { to });
              }}
            />
            <MoneyInput
              currency={currency}
              name={`${path}.bands.${String(index)}.point_minor`}
              label={t("pricingEditor.pricePerPoint", {
                defaultValue: "Price per point",
              })}
              help={t("pricingEditor.pricePerPointHelp", {
                defaultValue: "Price for one point, such as 0.015.",
              })}
              value={band.point_minor}
              change={(point_minor) => {
                setBand(index, { point_minor });
              }}
            />
          </div>
          <Action
            variant="secondary"
            onClick={() => {
              patch({ bands: bands.filter((_, j) => j !== index) });
            }}
          >
            {t("pricingEditor.removeBandNumber", {
              defaultValue: "Remove band {{number}}",
              number: index + 1,
            })}
          </Action>
        </fieldset>
      ))}
      <Action
        name={`${path}.bands`}
        variant="secondary"
        disabled={bands.length >= 300}
        onClick={() => {
          const start = bands.at(-1)?.to ?? 0;
          patch({
            bands: [...bands, { from: start, to: start + 1, point_minor: "" }],
          });
        }}
      >
        {t("pricingEditor.addBand", { defaultValue: "Add band" })}
      </Action>
    </>
  );
}
