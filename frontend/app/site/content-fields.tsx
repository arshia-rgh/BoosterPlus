import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { HomeSectionPanel, type HomeNavigation } from "./home-editor";
import { HomeDiscoveryFields, PolicyFields } from "./discovery-fields";
import {
  useState,
  useId,
  useContext,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { FieldValidation, fieldError } from "../ui/form-validation";
import { Text, Check } from "../catalog/controls";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import { Disclosure } from "../ui/primitives/disclosure";
import { RowButton } from "./row-button";
import { value } from "../identity/identity";
import { parseContent, validateContentDraft } from "./validation";
import {
  homeDiscoverySchema,
  legalSchema,
  defaultHome,
  homeSchema,
  retentionSchema,
  type Content,
} from "./model";
const fieldLimits = new Map<string, number>([
  ["headline", 80],
  ["accent", 80],
  ["description", 400],
  ["notice", 300],
  ["start_rank", 60],
  ["end_rank", 60],
  ["scene_description", 400],
  ["contact_email", 254],
  ["support_hours", 300],
  ["text", 50000],
  ["policy_text", 10000],
  ["backup_policy", 4000],
  ["label", 64],
  ["activity_subject", 100],
  ["availability_subject", 100],
  ["activity_intro", 500],
  ["availability_intro", 500],
  ["footer", 1000],
]);
function Field({
  name,
  label,
  initial = "",
  multiline = false,
  wide = multiline,
  required = true,
  type = "text",
}: {
  name: string;
  label: string;
  initial?: string;
  multiline?: boolean;
  /** Takes the whole row; long texts do unless told otherwise. */
  wide?: boolean;
  required?: boolean;
  type?: "text" | "number";
}) {
  const id = useId();
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  const fieldRef = useCallback(
    (input: HTMLInputElement | HTMLTextAreaElement | null) => {
      if (input && register) return register({ name, id, label });
    },
    [name, id, label, register],
  );
  const { t, locale } = useI18n("site");
  const error = fieldError(validation, name, t, locale);
  const common = {
    ref: fieldRef,
    id,
    name,
    defaultValue: initial,
    required,
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? id + "-error" : undefined,
    onChange: () => validation?.correct(name),
  };
  return (
    <div className="catalog-label" data-wide={wide || undefined}>
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea
          dir="auto"
          {...common}
          maxLength={fieldLimits.get(name) ?? 400}
        />
      ) : (
        <input
          {...common}
          type={type}
          dir={
            type === "number" || /(?:email|href|rank)/.test(name)
              ? "ltr"
              : "auto"
          }
          min={type === "number" ? 0 : undefined}
          max={type === "number" ? 36500 : undefined}
          step={type === "number" ? 1 : undefined}
          maxLength={fieldLimits.get(name) ?? 400}
        />
      )}
      {error && (
        <p id={id + "-error"} className="field-error">
          <Icon name="warning-circle" size="sm" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
function Toggle({
  name,
  label,
  initial,
}: {
  name: string;
  label: string;
  initial: boolean;
}) {
  const [checked, setChecked] = useState(initial);
  return (
    <Check name={name} label={label} value={checked} change={setChecked} />
  );
}
function HomeFields({
  data,
  navigation,
}: {
  data: Content["data"];
  navigation: HomeNavigation;
}) {
  const { t, formatNumber } = useI18n("site");
  const parsed = homeSchema.safeParse(data),
    initial = parsed.success ? parsed.data : defaultHome;
  const rowPrefix = useId();
  const nextFAQ = useRef(initial.faqs.length);
  const nextOffering = useRef(initial.featured.length);
  const [faqs, setFAQs] = useState(() =>
      initial.faqs.map((item, index) => ({
        ...item,
        editorId: `${rowPrefix}-faq-${String(index)}`,
      })),
    ),
    [featured, setFeatured] = useState(() =>
      initial.featured.map((item, index) => ({
        ...item,
        editorId: `${rowPrefix}-offering-${String(index)}`,
      })),
    );
  const newRow = useRef<string | null>(null);
  // A row added here mounts open (defaultOpen), then its first field takes focus.
  const [addedRow, setAddedRow] = useState<string | null>(null);
  useEffect(() => {
    const id = newRow.current;
    if (!id) return;
    const row = document.getElementById(id);
    if (!row) return;
    newRow.current = null;
    row.querySelector<HTMLElement>("input, textarea")?.focus();
  }, [faqs.length, featured.length]);
  return (
    <div className="home-editor-fields" id={`${navigation.id}-fields`}>
      <HomeSectionPanel section="introduction" navigation={navigation}>
        <Field
          name="headline"
          label={t("contentFields.headline", { defaultValue: "Headline" })}
          initial={initial.headline}
          multiline
          wide={false}
        />
        <Field
          name="accent"
          label={t("contentFields.headlineAccent", {
            defaultValue: "Headline accent",
          })}
          initial={initial.accent}
        />
        <Field
          name="description"
          label={t("contentFields.introduction", {
            defaultValue: "Introduction",
          })}
          initial={initial.description}
          multiline
        />
        <Field
          name="notice"
          label={t("contentFields.availabilityNotice", {
            defaultValue: "Availability notice",
          })}
          initial={initial.notice}
          required={false}
          wide
        />
      </HomeSectionPanel>
      <HomeSectionPanel section="story" navigation={navigation}>
        <Field
          name="start_rank"
          label={t("contentFields.startingRankLabel", {
            defaultValue: "Starting rank label",
          })}
          initial={initial.start_rank}
        />
        <Field
          name="end_rank"
          label={t("contentFields.destinationRankLabel", {
            defaultValue: "Destination rank label",
          })}
          initial={initial.end_rank}
        />
        <Field
          name="scene_description"
          label={t("contentFields.rankJourneyDescription", {
            defaultValue: "Rank journey description",
          })}
          initial={initial.scene_description}
          multiline
        />
        <label className="catalog-label">
          {t("contentFields.heroArtwork", { defaultValue: "Hero artwork" })}
          <select name="artwork" defaultValue={initial.artwork}>
            {/* The stored value keeps its old name (API contract); the
                home now shows PLAYORA's portal artwork for it. */}
            <option value="ascension">
              {t("contentFields.pLAYORAArtwork", {
                defaultValue: "PLAYORA artwork",
              })}
            </option>
            <option value="none">
              {t("contentFields.noArtwork", { defaultValue: "No artwork" })}
            </option>
          </select>
        </label>
        {(
          [
            [
              "show_scene",
              t("contentFields.showAnimatedRankJourney", {
                defaultValue: "Show animated rank journey",
              }),
              initial.show_scene,
            ],
            [
              "show_pathways",
              t("contentFields.showBoostPathways", {
                defaultValue: "Show boost pathways",
              }),
              initial.show_pathways,
            ],
            [
              "show_steps",
              t("contentFields.showOrderSteps", {
                defaultValue: "Show order steps",
              }),
              initial.show_steps,
            ],
          ] as const
        ).map(([name, label, checked]) => (
          <label className="catalog-check" data-wide key={name}>
            <input type="checkbox" name={name} defaultChecked={checked} />
            {label}
          </label>
        ))}
      </HomeSectionPanel>
      <HomeSectionPanel section="contact" navigation={navigation}>
        <Field
          name="contact_email"
          label={t("contentFields.businessContactEmail", {
            defaultValue: "Business contact email",
          })}
          initial={initial.contact_email}
          required={false}
        />
        <Field
          name="support_hours"
          label={t("contentFields.supportHoursAndTimezone", {
            defaultValue: "Support hours and timezone",
          })}
          initial={initial.support_hours}
          required={false}
        />
      </HomeSectionPanel>
      <HomeDiscoveryFields
        data={data}
        collapseIntroductions
        renderSection={(section, content) => (
          <HomeSectionPanel section={section} navigation={navigation}>
            {content}
          </HomeSectionPanel>
        )}
      />
      <HomeSectionPanel section="faqs" navigation={navigation}>
        <p>
          {t("contentFields.questionCount", {
            defaultValue: "Frequently asked questions · {{countLabel}} of 20",
            countLabel: formatNumber(faqs.length),
          })}
        </p>
        {faqs.map((faq, i) => (
          <Disclosure
            className="home-item-disclosure"
            key={faq.editorId}
            id={faq.editorId}
            defaultOpen={faq.editorId === addedRow}
            summary={
              <>
                {t("contentFields.questionNumber", {
                  defaultValue: "Question {{index}}",
                  index: formatNumber(i + 1),
                })}
                <small>
                  <bdi>
                    {faq.question.trim() ||
                      t("contentFields.newQuestion", {
                        defaultValue: "New question",
                      })}
                  </bdi>
                </small>
              </>
            }
          >
            <Text
              name={`faqs.${String(i)}.question`}
              dir="auto"
              label={t("contentFields.question", { defaultValue: "Question" })}
              value={faq.question}
              change={(v) => {
                setFAQs(
                  faqs.map((f, j) => (j === i ? { ...f, question: v } : f)),
                );
              }}
            />
            <Text
              name={`faqs.${String(i)}.answer`}
              dir="auto"
              label={t("contentFields.answer", { defaultValue: "Answer" })}
              multiline
              value={faq.answer}
              change={(v) => {
                setFAQs(
                  faqs.map((f, j) => (j === i ? { ...f, answer: v } : f)),
                );
              }}
            />
            <RowButton
              small
              onClick={() => {
                setFAQs(faqs.filter((_, j) => i !== j));
              }}
            >
              {t("contentFields.removeQuestion", {
                defaultValue: "Remove question {{index}}",
                index: formatNumber(i + 1),
              })}
            </RowButton>
          </Disclosure>
        ))}
        <RowButton
          disabled={faqs.length >= 20}
          onClick={() => {
            const editorId = `${rowPrefix}-faq-${String(nextFAQ.current++)}`;
            newRow.current = editorId;
            setAddedRow(editorId);
            setFAQs([...faqs, { question: "", answer: "", editorId }]);
          }}
        >
          {t("contentFields.addQuestion", { defaultValue: "Add question" })}
        </RowButton>
        <input
          type="hidden"
          name="faqs"
          value={JSON.stringify(
            faqs.map(({ question, answer }) => ({ question, answer })),
          )}
        />
      </HomeSectionPanel>
      <HomeSectionPanel section="featured" navigation={navigation}>
        <p>
          {t("contentFields.offeringCount", {
            defaultValue: "{{countLabel}} of 8 offerings",
            countLabel: formatNumber(featured.length),
          })}
        </p>
        <p>
          {t("contentFields.useAPublishedGamesOrAccountsDestination", {
            defaultValue:
              "Use a published /games or /accounts destination. Payment and availability stay governed by the offering.",
          })}
        </p>
        {featured.map((item, i) => (
          <Disclosure
            className="home-item-disclosure"
            key={item.editorId}
            id={item.editorId}
            defaultOpen={item.editorId === addedRow}
            summary={
              <>
                {t("contentFields.offeringNumber", {
                  defaultValue: "Featured offering {{index}}",
                  index: formatNumber(i + 1),
                })}
                <small>
                  {item.label.trim() ||
                    t("contentFields.newOffering", {
                      defaultValue: "New offering",
                    })}
                </small>
              </>
            }
          >
            <Text
              name={`featured.${String(i)}.label`}
              dir="auto"
              label={t("contentFields.offeringLabel", {
                defaultValue: "Offering label",
              })}
              value={item.label}
              change={(v) => {
                setFeatured(
                  featured.map((f, j) => (j === i ? { ...f, label: v } : f)),
                );
              }}
            />
            <Text
              name={`featured.${String(i)}.href`}
              dir="ltr"
              label={t("contentFields.internalOfferingPath", {
                defaultValue: "Internal offering path",
              })}
              value={item.href}
              change={(v) => {
                setFeatured(
                  featured.map((f, j) => (j === i ? { ...f, href: v } : f)),
                );
              }}
            />
            <RowButton
              small
              onClick={() => {
                setFeatured(featured.filter((_, j) => i !== j));
              }}
            >
              {t("contentFields.removeOffering", {
                defaultValue: "Remove offering {{index}}",
                index: formatNumber(i + 1),
              })}
            </RowButton>
          </Disclosure>
        ))}
        <RowButton
          disabled={featured.length >= 8}
          onClick={() => {
            const editorId = `${rowPrefix}-offering-${String(nextOffering.current++)}`;
            newRow.current = editorId;
            setAddedRow(editorId);
            setFeatured([...featured, { label: "", href: "/games", editorId }]);
          }}
        >
          {t("contentFields.addFeaturedOffering", {
            defaultValue: "Add featured offering",
          })}
        </RowButton>
        <input
          type="hidden"
          name="featured"
          value={JSON.stringify(
            featured.map(({ label, href }) => ({ label, href })),
          )}
        />
      </HomeSectionPanel>
    </div>
  );
}
function RetentionFields({ data }: { data: Content["data"] }) {
  const { t } = useI18n("site");
  const parsed = retentionSchema.safeParse(data),
    initial = parsed.success ? parsed.data : null;
  return (
    <div className="content-fields">
      <p className="staff-small staff-muted">
        {t("contentFields.enterEveryPeriodExplicitlyTheseAreMinimum", {
          defaultValue:
            "Enter every period explicitly. These are minimum days after the latest relevant record before profile erasure. Active business records always hold deletion. Financial agreements, transfer evidence, dispute evidence and audit history are preserved. Backup erasure follows the policy entered below.",
        })}
      </p>
      <div className="content-days">
        {(
          [
            [
              "financial_days",
              t("contentFields.financialRecords", {
                defaultValue: "Financial records",
              }),
            ],
            [
              "dispute_days",
              t("contentFields.closedDisputes", {
                defaultValue: "Closed disputes",
              }),
            ],
            [
              "audit_days",
              t("contentFields.securityAuditHistory", {
                defaultValue: "Security audit history",
              }),
            ],
            [
              "support_days",
              t("contentFields.resolvedOrdinarySupport", {
                defaultValue: "Resolved ordinary support",
              }),
            ],
            [
              "grace_days",
              t("contentFields.gracePeriodAfterRequest", {
                defaultValue: "Grace period after request",
              }),
            ],
          ] as const
        ).map(([name, label]) => (
          <Field
            key={name}
            name={name}
            label={t("contentFields.daysLabel", {
              defaultValue: "{{label}} (days)",
              label,
            })}
            type="number"
            initial={String(
              new Map([
                ["financial_days", initial?.financial_days],
                ["dispute_days", initial?.dispute_days],
                ["audit_days", initial?.audit_days],
                ["support_days", initial?.support_days],
                ["grace_days", initial?.grace_days],
              ]).get(name) ?? "",
            )}
          />
        ))}
      </div>
      <Field
        name="policy_text"
        label={t(
          "contentFields.customerFacingRetentionAndRetainedEvidencePolicy",
          {
            defaultValue:
              "Customer-facing retention and retained-evidence policy",
          },
        )}
        initial={initial?.policy_text ?? ""}
        multiline
      />
      <Field
        name="backup_policy"
        label={t("contentFields.backupRetentionAndDeletionPolicy", {
          defaultValue: "Backup retention and deletion policy",
        })}
        initial={initial?.backup_policy ?? ""}
        multiline
      />
      <Toggle
        name="preserve_evidence"
        initial={initial?.preserve_evidence ?? false}
        label={t("contentFields.iApprovePreservingFinancialDisputeAndAudit", {
          defaultValue:
            "I approve preserving financial, dispute and audit evidence as described above.",
        })}
      />
      <Toggle
        name="enabled"
        initial={initial?.enabled ?? false}
        label={t(
          "contentFields.enableCustomerDeletionRequestsUnderThisPublished",
          {
            defaultValue:
              "Enable customer deletion requests under this published policy",
          },
        )}
      />
    </div>
  );
}
function rawContentData(
  kind: string,
  data: FormData,
  t: Translator,
  locale: Locale,
): Record<string, unknown> {
  if (kind === "legal")
    return parseContent(
      legalSchema,
      {
        text: value(data, "text"),
        sections: JSON.parse(value(data, "sections")) as unknown,
      },
      t,
      locale,
    );
  if (kind === "notifications")
    return Object.fromEntries(
      [
        "activity_subject",
        "activity_intro",
        "availability_subject",
        "availability_intro",
        "footer",
      ].map((key) => [key, value(data, key)]),
    );
  if (kind === "retention")
    return parseContent(
      retentionSchema,
      {
        enabled: data.has("enabled"),
        preserve_evidence: data.has("preserve_evidence"),
        policy_text: value(data, "policy_text"),
        backup_policy: value(data, "backup_policy"),
        ...Object.fromEntries(
          [
            "financial_days",
            "dispute_days",
            "audit_days",
            "support_days",
            "grace_days",
          ].map((key) => [
            key,
            value(data, key) === "" ? null : Number(value(data, key)),
          ]),
        ),
      },
      t,
      locale,
    );
  return parseContent(
    homeSchema,
    {
      ...parseContent(
        homeDiscoverySchema,
        JSON.parse(value(data, "discovery_content")) as unknown,
        t,
        locale,
      ),
      ...Object.fromEntries(
        [
          "headline",
          "accent",
          "description",
          "notice",
          "start_rank",
          "end_rank",
          "scene_description",
          "artwork",
          "contact_email",
          "support_hours",
        ].map((key) => [key, value(data, key)]),
      ),
      ...Object.fromEntries(
        ["show_scene", "show_steps", "show_pathways"].map((key) => [
          key,
          data.has(key),
        ]),
      ),
      faqs: JSON.parse(value(data, "faqs")) as unknown,
      featured: JSON.parse(value(data, "featured")) as unknown,
    },
    t,
    locale,
  );
}

export function contentData(
  kind: string,
  data: FormData,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): Record<string, unknown> {
  return validateContentDraft(
    kind,
    rawContentData(kind, data, t, locale),
    t,
    locale,
  );
}

export function ContentFields({
  kind,
  content,
  homeNavigation,
}: {
  kind: string;
  content: Content;
  homeNavigation: HomeNavigation;
}) {
  const { t } = useI18n("site");
  const draftValues = new Map(Object.entries(content.data));
  return (
    <>
      {kind === "home" ? (
        <HomeFields data={content.data} navigation={homeNavigation} />
      ) : kind === "notifications" ? (
        <div className="content-fields">
          <p className="staff-small staff-muted">
            {t("contentFields.plainTextOnlySignInLinksUnsubscribeLinks", {
              defaultValue:
                "Plain text only. Sign-in links, unsubscribe links, consent checks and availability warnings remain mandatory. Authentication emails are separate.",
            })}
          </p>
          {(
            [
              [
                "activity_subject",
                t("contentFields.activityEmailSubject", {
                  defaultValue: "Activity email subject",
                }),
                "New activity on PLAYORA",
              ],
              [
                "availability_subject",
                t("contentFields.availabilityEmailSubject", {
                  defaultValue: "Availability email subject",
                }),
                "An offer you follow has availability",
              ],
              [
                "activity_intro",
                t("contentFields.activityEmailIntroduction", {
                  defaultValue: "Activity email introduction",
                }),
                "There is an update in your PLAYORA account.",
              ],
              [
                "availability_intro",
                t("contentFields.availabilityEmailIntroduction", {
                  defaultValue: "Availability email introduction",
                }),
                "An offer matching your subscription is available.",
              ],
              [
                "footer",
                t("contentFields.emailFooter", {
                  defaultValue: "Email footer",
                }),
                "",
              ],
            ] as const
          ).map(([name, label, fallback]) => (
            <Field
              key={name}
              name={name}
              label={label}
              multiline={!name.endsWith("subject")}
              wide={name === "footer"}
              required={name !== "footer"}
              initial={
                typeof draftValues.get(name) === "string"
                  ? String(draftValues.get(name))
                  : fallback
              }
            />
          ))}
          <Note tone="info">
            {t("contentFields.scheduledEmailsRemainInEnglish", {
              defaultValue: "Scheduled emails remain in English.",
            })}
          </Note>
        </div>
      ) : kind === "retention" ? (
        <RetentionFields data={content.data} />
      ) : (
        <div className="content-fields">
          <p className="staff-small staff-muted">
            {t("contentFields.publishingNewTermsRequiresTheNewVersion", {
              defaultValue:
                "After you publish new terms, users must accept them at their next sign-in and when they accept a new order. Existing agreements keep the version already accepted.",
            })}
          </p>
          <Field
            name="text"
            label={t("contentFields.approvedAccountTermsAndPrivacyText", {
              defaultValue: "Approved account terms and privacy text",
            })}
            initial={
              typeof content.data.text === "string" ? content.data.text : ""
            }
            multiline
          />
          <PolicyFields data={content.data} />
        </div>
      )}
    </>
  );
}
