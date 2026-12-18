import { useI18n } from "../i18n/provider";
import {
  Action,
  Check,
  Ordering,
  Select,
  Text,
  move,
  nextKey,
} from "./controls";
import { FieldEditor, RuleEditor } from "./editor-parts";
import {
  emptyField,
  intakeService,
  type Configuration,
  type IntakeForm,
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";

export default function IntakeEditor({
  config,
  change,
}: {
  config: Configuration;
  change: (value: IntakeForm | undefined) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const form = config.intake;
  return (
    <section className="catalog-section">
      <h2>
        {t("intakeEditor.accountResaleIntake", {
          defaultValue: "Account resale intake",
        })}
      </h2>
      <p>
        {t("intakeEditor.declareTheOrdinaryAttributesSellersMustProvide", {
          defaultValue:
            "Declare the ordinary attributes sellers must provide for private review. This does not publish inventory or offer a purchase price. Ownership screenshots use the private review conversation; credentials belong to a later secure transfer.",
        })}
      </p>
      <Check
        label={t("intakeEditor.acceptAccountSubmissions", {
          defaultValue: "Accept account submissions",
        })}
        value={!!form}
        change={(enabled) => {
          change(
            enabled
              ? {
                  name: t("intakeEditor.accountReview", {
                    defaultValue: "Account review",
                  }),
                  description: "",
                  fields: [],
                  rules: [],
                }
              : undefined,
          );
        }}
      />
      {form && (
        <>
          <Text
            name="intake.name"
            label={t("intakeEditor.intakeFormName", {
              defaultValue: "Intake form name",
            })}
            value={form.name}
            change={(name) => {
              change({ ...form, name });
            }}
          />
          <Text
            name="intake.description"
            label={t("intakeEditor.intakeInstructions", {
              defaultValue: "Intake instructions",
            })}
            multiline
            value={form.description}
            change={(description) => {
              change({ ...form, description });
            }}
          />
          {form.fields.map((field, index) => (
            <Disclosure
              key={index}
              className="catalog-disclosure"
              summary={t("intakeEditor.accountAttribute", {
                defaultValue: "Account attribute: {{field}}",
                field: `\u2068${field.label}\u2069`,
              })}
            >
              <div className="catalog-disclosure-body">
                <FieldEditor
                  path={`intake.fields.${String(index)}`}
                  intake
                  field={field}
                  service={intakeService(form)}
                  config={config}
                  change={(patch) => {
                    change({
                      ...form,
                      fields: form.fields.map((f, i) =>
                        i === index ? { ...f, ...patch } : f,
                      ),
                    });
                  }}
                />
                <Ordering
                  index={index}
                  count={form.fields.length}
                  change={(direction) => {
                    change({
                      ...form,
                      fields: move(form.fields, index, direction),
                    });
                  }}
                  remove={() => {
                    change({
                      ...form,
                      fields: form.fields.filter((_, i) => i !== index),
                    });
                  }}
                />
              </div>
            </Disclosure>
          ))}
          <Action
            disabled={form.fields.length >= 40}
            onClick={() => {
              change({
                ...form,
                fields: [
                  ...form.fields,
                  {
                    ...emptyField(nextKey("attribute", form.fields), t),
                    stage: "order",
                  },
                ],
              });
            }}
          >
            {t("intakeEditor.addAccountAttribute", {
              defaultValue: "Add account attribute",
            })}
          </Action>
          <Disclosure
            className="catalog-disclosure"
            summary={t("intakeEditor.fieldsForThePublicAccountSummary", {
              defaultValue: "Fields for the public account summary",
            })}
          >
            <div className="catalog-disclosure-body">
              <p>
                {t("intakeEditor.letStaffCopyTheseSellerClaimsInto", {
                  defaultValue:
                    "Let staff copy these seller claims into a listing for review. Nothing is published automatically.",
                })}
              </p>
              {(
                [
                  [
                    "hero_count",
                    t("intakeEditor.heroCountField", {
                      defaultValue: "Hero count field",
                    }),
                    "integer",
                    form.summary?.hero_count ?? "",
                  ],
                  [
                    "skin_count",
                    t("intakeEditor.totalSkinsField", {
                      defaultValue: "Total skins field",
                    }),
                    "integer",
                    form.summary?.skin_count ?? "",
                  ],
                  [
                    "skin_collection",
                    t("intakeEditor.skinCollectionField", {
                      defaultValue: "Skin collection field",
                    }),
                    "cosmetics",
                    form.summary?.skin_collection ?? "",
                  ],
                  [
                    "selling_point",
                    t("intakeEditor.sellingPointField", {
                      defaultValue: "Selling point field",
                    }),
                    "short_text",
                    form.summary?.selling_point ?? "",
                  ],
                  [
                    "has_skins",
                    t("intakeEditor.hasSkinsField", {
                      defaultValue: "Has skins field",
                    }),
                    "boolean",
                    form.summary?.has_skins ?? "",
                  ],
                ] as const
              ).map(([key, label, type, selected]) => (
                <Select
                  key={key}
                  name={`intake.summary.${key}`}
                  label={label}
                  value={selected}
                  options={[
                    [
                      "",
                      t("intakeEditor.notMapped", {
                        defaultValue: "Not mapped",
                      }),
                    ],
                    ...form.fields
                      .filter((f) => f.type === type)
                      .map((f) => [f.key, f.label] as [string, string]),
                  ]}
                  change={(value) => {
                    change({
                      ...form,
                      summary: {
                        hero_count: "",
                        skin_collection: "",
                        selling_point: "",
                        has_skins: "",
                        ...form.summary,
                        [key]: value,
                      },
                    });
                  }}
                />
              ))}
            </div>
          </Disclosure>
          {form.rules.map((rule, index) => (
            <Disclosure
              key={index}
              className="catalog-disclosure"
              summary={t("intakeEditor.accountRule", {
                defaultValue: "Account rule: {{key}}",
                key: `\u2068${rule.key}\u2069`,
              })}
            >
              <div className="catalog-disclosure-body">
                <RuleEditor
                  config={config}
                  path={`intake.rules.${String(index)}`}
                  rule={rule}
                  fields={form.fields}
                  change={(patch) => {
                    change({
                      ...form,
                      rules: form.rules.map((r, i) =>
                        i === index ? { ...r, ...patch } : r,
                      ),
                    });
                  }}
                />
                <Ordering
                  index={index}
                  count={form.rules.length}
                  change={(direction) => {
                    change({
                      ...form,
                      rules: move(form.rules, index, direction),
                    });
                  }}
                  remove={() => {
                    change({
                      ...form,
                      rules: form.rules.filter((_, i) => i !== index),
                    });
                  }}
                />
              </div>
            </Disclosure>
          ))}
          <Action
            disabled={form.rules.length >= 40}
            onClick={() => {
              change({
                ...form,
                rules: [
                  ...form.rules,
                  {
                    key: nextKey("intake_rule", form.rules),
                    kind: "reject",
                    message: t("intakeEditor.theseSelectionsNeedCorrection", {
                      defaultValue: "These selections need correction.",
                    }),
                    from: "",
                    to: "",
                    from_units: "",
                    to_units: "",
                  },
                ],
              });
            }}
          >
            {t("intakeEditor.addAccountRule", {
              defaultValue: "Add account rule",
            })}
          </Action>
        </>
      )}
    </section>
  );
}
