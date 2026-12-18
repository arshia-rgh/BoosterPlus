import { useI18n } from "../i18n/provider";
import { Action, ConditionEditor, Select, Text, nextKey } from "./controls";
import type { Service, PriceSurcharge } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";

export default function SurchargeEditor({
  path,
  service,
  change,
}: {
  path: string;
  service: Service;
  change: (rules: PriceSurcharge[]) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const rules = service.pricing?.surcharges ?? [];
  const fields = service.fields.filter((f) => f.stage === "estimate");
  const counts = fields.filter(
    (f) =>
      f.type === "multiselect" &&
      f.max_selections > 0 &&
      f.max_selections <= 30,
  );
  return (
    <section className="catalog-section">
      <h4>
        {t("surchargeEditor.basePriceSurcharges", {
          defaultValue: "Base-price surcharges",
        })}
      </h4>
      <p>
        {t("surchargeEditor.eachMatchingPreferenceAddsAPercentageOf", {
          defaultValue:
            "Each matching preference adds a percentage of the same base, after the operations above and minimum price. Surcharges never multiply each other. The maximum estimate still applies.",
        })}
      </p>
      {rules.map((rule, i) => {
        const p = `${path}.${String(i)}`;
        const patch = (value: Partial<PriceSurcharge>) => {
          change(rules.map((r, j) => (i === j ? { ...r, ...value } : r)));
        };
        return (
          <Disclosure
            className="catalog-disclosure"
            key={i}
            summary={
              rule.label ||
              t("surchargeEditor.newSurcharge", {
                defaultValue: "New surcharge",
              })
            }
          >
            <div className="catalog-disclosure-body">
              <Text
                name={`${p}.key`}
                label={t("surchargeEditor.surchargeKey", {
                  defaultValue: "Surcharge key",
                })}
                value={rule.key}
                change={(key) => {
                  patch({ key });
                }}
              />
              <Text
                name={`${p}.label`}
                label={t("surchargeEditor.surchargeBreakdownLabel", {
                  defaultValue: "Surcharge breakdown label",
                })}
                value={rule.label}
                change={(label) => {
                  patch({ label });
                }}
              />
              <Select
                name={`${p}.kind`}
                label={t("surchargeEditor.surchargeType", {
                  defaultValue: "Surcharge type",
                })}
                value={rule.kind}
                options={[
                  [
                    "percentage",
                    t("surchargeEditor.percentageOfBase", {
                      defaultValue: "Percentage of base",
                    }),
                  ],
                  [
                    "selection_count",
                    t("surchargeEditor.percentageBySelectedCount", {
                      defaultValue: "Percentage by selected count",
                    }),
                  ],
                ]}
                change={(kind) => {
                  if (kind === "percentage" || kind === "selection_count")
                    patch({ kind, value: "", field: "", rates: [] });
                }}
              />
              {rule.kind === "percentage" ? (
                <Text
                  name={`${p}.value`}
                  label={t("surchargeEditor.percentageToAdd", {
                    defaultValue: "Percentage to add",
                  })}
                  value={rule.value}
                  change={(value) => {
                    patch({ value });
                  }}
                  help={t("surchargeEditor.forExample200AddsTwiceTheBase", {
                    defaultValue:
                      "For example, 200 adds twice the base price. 0–10,000%.",
                  })}
                />
              ) : (
                <>
                  <Select
                    name={`${p}.field`}
                    label={t("surchargeEditor.countSelectedChoicesIn", {
                      defaultValue: "Count selected choices in",
                    })}
                    value={rule.field}
                    options={[
                      [
                        "",
                        t("surchargeEditor.chooseField", {
                          defaultValue: "Choose field",
                        }),
                      ],
                      ...counts.map(
                        (f) => [f.key, f.label] as [string, string],
                      ),
                    ]}
                    change={(field) => {
                      const max =
                        counts.find((f) => f.key === field)?.max_selections ??
                        0;
                      patch({
                        field,
                        rates: Array.from({ length: max }, (_, n) => ({
                          count: n + 1,
                          percent: "",
                        })),
                      });
                    }}
                  />
                  <p className="quiet">
                    {t("surchargeEditor.noSelectionAddsNothingSetAPercentage", {
                      defaultValue:
                        "No selection adds nothing. Set a percentage for every selectable count.",
                    })}
                  </p>
                  {rule.rates.map((rate, j) => (
                    <Text
                      key={j}
                      name={`${p}.rates.${String(j)}.percent`}
                      label={t("surchargeEditor.selectionPercentage", {
                        defaultValue:
                          "Percentage to add for {{count}} selected",
                        count: rate.count,
                      })}
                      value={rate.percent}
                      change={(percent) => {
                        patch({
                          rates: rule.rates.map((r, k) =>
                            k === j ? { ...r, percent } : r,
                          ),
                        });
                      }}
                    />
                  ))}
                </>
              )}
              <ConditionEditor
                path={`${p}.when`}
                label={t("surchargeEditor.applySurchargeWhen", {
                  defaultValue: "Apply surcharge when",
                })}
                fields={fields}
                value={rule.when}
                change={(when) => {
                  if (when) patch({ when });
                  else
                    change(
                      rules.map((r, j) => {
                        if (i !== j) return r;
                        const updated = { ...r };
                        delete updated.when;
                        return updated;
                      }),
                    );
                }}
              />
              <Action
                onClick={() => {
                  change(rules.filter((_, j) => i !== j));
                }}
              >
                {t("surchargeEditor.removeSurcharge", {
                  defaultValue: "Remove surcharge",
                })}
              </Action>
            </div>
          </Disclosure>
        );
      })}
      <Action
        disabled={rules.length >= 20}
        onClick={() => {
          change([
            ...rules,
            {
              key: nextKey("surcharge", [
                ...(service.pricing?.rules ?? []),
                ...rules,
              ]),
              label: t("surchargeEditor.newSurcharge", {
                defaultValue: "New surcharge",
              }),
              kind: "percentage",
              value: "",
              field: "",
              rates: [],
            },
          ]);
        }}
      >
        {t("surchargeEditor.addBasePriceSurcharge", {
          defaultValue: "Add base-price surcharge",
        })}
      </Action>
    </section>
  );
}
