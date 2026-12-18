import { useI18n } from "../i18n/provider";
import { AgreementTemplate } from "../resale/agreement-template";
import { Action, Check, Ordering, Text, move, nextKey } from "./controls";
import { FieldEditor, RuleEditor } from "./editor-parts";
import {
  emptyField,
  reviewService,
  type Configuration,
  type ReviewPolicy,
} from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
export default function ReviewPolicyEditor({
  config,
  change,
}: {
  config: Configuration;
  change: (value: ReviewPolicy | undefined) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const policy = config.review_policy;
  return (
    <section className="catalog-section">
      <h2>
        {t("reviewPolicyEditor.verifiedPurchaseReviewPolicy", {
          defaultValue: "Verified-purchase review policy",
        })}
      </h2>
      <p>
        {t(
          "reviewPolicyEditor.declareThePublicationRulesBeforeAcceptingFeedback",
          {
            defaultValue:
              "Declare the publication rules before accepting feedback. Moderate personal data, spam, abuse and unrelated content; a low rating alone is not a reason to reject a review. Staff cannot rewrite customer feedback.",
          },
        )}
      </p>
      <Check
        label={t("reviewPolicyEditor.acceptVerifiedPurchaseReviews", {
          defaultValue: "Accept verified-purchase reviews",
        })}
        value={!!policy}
        change={(enabled) => {
          change(enabled ? { content: "", fields: [], rules: [] } : undefined);
        }}
      />
      {policy && (
        <>
          <AgreementTemplate
            label={t("reviewPolicyEditor.replaceWithApprovedReviewRules", {
              defaultValue: "Replace with approved review rules",
            })}
            apply={(defaults) => {
              change({ ...policy, content: defaults.review_policy });
            }}
          />
          <Text
            name="review_policy.content"
            label={t("reviewPolicyEditor.reviewPublicationPolicy", {
              defaultValue: "Review publication policy",
            })}
            multiline
            value={policy.content}
            change={(content) => {
              change({ ...policy, content });
            }}
            help={t("reviewPolicyEditor.plainTextUpTo8000CharactersCustomers", {
              defaultValue:
                "Plain text, up to 8,000 characters. Customers accept the published version when writing or editing feedback.",
            })}
          />
          {policy.fields.map((field, index) => (
            <Disclosure
              key={index}
              className="catalog-disclosure"
              summary={t("reviewPolicyEditor.feedbackAttribute", {
                defaultValue: "Feedback attribute: {{field}}",
                field: `\u2068${field.label}\u2069`,
              })}
            >
              <div className="catalog-disclosure-body">
                <FieldEditor
                  intake
                  field={field}
                  service={reviewService(policy, t)}
                  config={config}
                  change={(patch) => {
                    change({
                      ...policy,
                      fields: policy.fields.map((f, i) =>
                        i === index ? { ...f, ...patch } : f,
                      ),
                    });
                  }}
                />
                <Ordering
                  index={index}
                  count={policy.fields.length}
                  change={(direction) => {
                    change({
                      ...policy,
                      fields: move(policy.fields, index, direction),
                    });
                  }}
                  remove={() => {
                    change({
                      ...policy,
                      fields: policy.fields.filter((_, i) => i !== index),
                    });
                  }}
                />
              </div>
            </Disclosure>
          ))}
          <Action
            disabled={policy.fields.length >= 40}
            onClick={() => {
              change({
                ...policy,
                fields: [
                  ...policy.fields,
                  {
                    ...emptyField(nextKey("feedback", policy.fields), t),
                    stage: "order",
                  },
                ],
              });
            }}
          >
            {t("reviewPolicyEditor.addFeedbackAttribute", {
              defaultValue: "Add feedback attribute",
            })}
          </Action>
          {policy.rules.map((rule, index) => (
            <Disclosure
              key={index}
              className="catalog-disclosure"
              summary={t("reviewPolicyEditor.feedbackRule", {
                defaultValue: "Feedback rule: {{key}}",
                key: `\u2068${rule.key}\u2069`,
              })}
            >
              <div className="catalog-disclosure-body">
                <RuleEditor
                  config={config}
                  rule={rule}
                  fields={policy.fields}
                  change={(patch) => {
                    change({
                      ...policy,
                      rules: policy.rules.map((r, i) =>
                        i === index ? { ...r, ...patch } : r,
                      ),
                    });
                  }}
                />
                <Ordering
                  index={index}
                  count={policy.rules.length}
                  change={(direction) => {
                    change({
                      ...policy,
                      rules: move(policy.rules, index, direction),
                    });
                  }}
                  remove={() => {
                    change({
                      ...policy,
                      rules: policy.rules.filter((_, i) => i !== index),
                    });
                  }}
                />
              </div>
            </Disclosure>
          ))}
          <Action
            disabled={policy.rules.length >= 40}
            onClick={() => {
              change({
                ...policy,
                rules: [
                  ...policy.rules,
                  {
                    key: nextKey("feedback_rule", policy.rules),
                    kind: "reject",
                    message: t(
                      "reviewPolicyEditor.reviewTheseFeedbackSelections",
                      { defaultValue: "Review these feedback selections." },
                    ),
                    from: "",
                    to: "",
                    from_units: "",
                    to_units: "",
                  },
                ],
              });
            }}
          >
            {t("reviewPolicyEditor.addFeedbackRule", {
              defaultValue: "Add feedback rule",
            })}
          </Action>
        </>
      )}
    </section>
  );
}
