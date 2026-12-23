import { serviceLabel } from "./content-labels";
import { useI18n } from "../i18n/provider";
import { useState, type ReactNode } from "react";
import { Check, Select, Text } from "../catalog/controls";
import MetricPolicyEditor from "../catalog/metric-policy-editor";
import { Disclosure } from "../ui/primitives/disclosure";
import { RowButton } from "./row-button";
import { homeSchema, legalSchema, type Content } from "./model";

const kinds = ["boost", "accounts", "shop", "payment", "news"] as const;
function IntroductionGroup({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: ReactNode;
}) {
  const { t } = useI18n("site");
  return collapsed ? (
    <Disclosure
      className="home-item-disclosure home-service-disclosure"
      summary={
        <>
          {label}
          <small>
            {t("discoveryFields.sectionTitleAndIntroduction", {
              defaultValue: "Section title and introduction",
            })}
          </small>
        </>
      }
    >
      {children}
    </Disclosure>
  ) : (
    <fieldset>
      <legend>{label}</legend>
      {children}
    </fieldset>
  );
}
export function HomeDiscoveryFields({
  data,
  renderSection,
  collapseIntroductions = false,
}: {
  data: Content["data"];
  renderSection?: (
    section: "services" | "statistics",
    content: ReactNode,
  ) => ReactNode;
  collapseIntroductions?: boolean;
}) {
  const { t, locale } = useI18n("site");
  const parsed = homeSchema.safeParse(data);
  const [savedIntroductions, setIntroductions] = useState(
    (parsed.success ? parsed.data.introductions : undefined) ??
      kinds.map((kind) => ({ kind, title: "", description: "" })),
  );
  const [includeIntroductions, setIncludeIntroductions] = useState(
    parsed.success && parsed.data.introductions != null,
  );
  const introductions = includeIntroductions ? savedIntroductions : undefined;
  const [metrics, setMetrics] = useState(
    parsed.success ? parsed.data.metrics : undefined,
  );
  const group = (section: "services" | "statistics", content: ReactNode) =>
    renderSection ? renderSection(section, content) : content;
  return (
    <>
      {group(
        "services",
        <section
          aria-label={t("discoveryFields.homepageServiceIntroductions", {
            defaultValue: "Homepage service introductions",
          })}
        >
          <h2 className="staff-label">
            {t("discoveryFields.serviceIntroductions", {
              defaultValue: "Service introductions",
            })}
          </h2>
          <p>
            {t("discoveryFields.homepageSectionsAppearInThisOrderBoost", {
              defaultValue:
                "Homepage sections appear in this order: Boost, Accounts, Shop, Payment, News. Every section leads to the game picker. Copy stays private until publication.",
            })}
          </p>
          <Check
            label={t("discoveryFields.useReviewedServiceIntroductions", {
              defaultValue: "Use reviewed service introductions",
            })}
            value={introductions != null}
            change={setIncludeIntroductions}
          />
          {introductions?.map((item, index) => (
            <IntroductionGroup
              key={item.kind}
              collapsed={collapseIntroductions}
              label={serviceLabel(item.kind, t)}
            >
              <Text
                name={`introductions.${String(index)}.title`}
                dir="auto"
                label={t("discoveryFields.sectionTitle", {
                  defaultValue: "{{section}} section title",
                  section:
                    locale === "en" ? item.kind : serviceLabel(item.kind, t),
                })}
                value={item.title}
                help={t("discoveryFields.upTo100Characters", {
                  defaultValue: "Up to 100 characters.",
                })}
                change={(title) => {
                  setIntroductions(
                    introductions.map((row) =>
                      row.kind === item.kind ? { ...row, title } : row,
                    ),
                  );
                }}
              />
              <Text
                name={`introductions.${String(index)}.description`}
                dir="auto"
                label={t("discoveryFields.sectionDescription", {
                  defaultValue: "{{section}} section description",
                  section:
                    locale === "en" ? item.kind : serviceLabel(item.kind, t),
                })}
                multiline
                value={item.description}
                help={t("discoveryFields.upTo1200CharactersUseReviewedClaims", {
                  defaultValue:
                    "Up to 1,200 characters. Use reviewed claims only.",
                })}
                change={(description) => {
                  setIntroductions(
                    introductions.map((row) =>
                      row.kind === item.kind ? { ...row, description } : row,
                    ),
                  );
                }}
              />
            </IntroductionGroup>
          ))}
        </section>,
      )}
      {group(
        "statistics",
        <MetricPolicyEditor
          path="metrics"
          value={metrics}
          change={setMetrics}
        />,
      )}
      <input
        type="hidden"
        name="discovery_content"
        value={JSON.stringify({ introductions, metrics })}
      />
    </>
  );
}

export function PolicyFields({ data }: { data: Content["data"] }) {
  const { t, formatNumber } = useI18n("site");
  const parsed = legalSchema.safeParse(data);
  const [sections, setSections] = useState(() =>
    (parsed.success ? (parsed.data.sections ?? []) : []).map((item) => ({
      ...item,
      editor_id: crypto.randomUUID(),
    })),
  );
  const options = [
    ["terms", t("discoveryFields.terms", { defaultValue: "Terms" })],
    ["privacy", t("discoveryFields.privacy", { defaultValue: "Privacy" })],
    ["refunds", t("discoveryFields.refunds", { defaultValue: "Refunds" })],
    [
      "account_sales",
      t("discoveryFields.accountSales", { defaultValue: "Account sales" }),
    ],
    ["contact", t("discoveryFields.contact", { defaultValue: "Contact" })],
    ["delivery", t("discoveryFields.delivery", { defaultValue: "Delivery" })],
    ["cookies", t("discoveryFields.cookies", { defaultValue: "Cookies" })],
    [
      "complaints",
      t("discoveryFields.complaints", { defaultValue: "Complaints" }),
    ],
  ] as const;
  return (
    <section
      aria-label={t("discoveryFields.policySections", {
        defaultValue: "Policy sections",
      })}
    >
      <h2 className="staff-label">
        {t("discoveryFields.policySections", {
          defaultValue: "Policy sections",
        })}
      </h2>
      <p>
        {t("discoveryFields.optionalStructuredSectionsArePartOfThis", {
          defaultValue:
            "Optional structured sections are part of this immutable legal revision. Keep the complete agreement above. Publishing does not rewrite a customer's previously accepted version. Enter approved policy; no legal text is generated here.",
        })}
      </p>
      {sections.map((item, index) => (
        <fieldset key={item.editor_id}>
          <legend>
            {t("discoveryFields.sectionNumber", {
              defaultValue: "Policy section {{index}}",
              index: formatNumber(index + 1),
            })}
          </legend>
          <Select
            name={`sections.${String(index)}.kind`}
            label={t("discoveryFields.policyKind", {
              defaultValue: "Policy kind",
            })}
            value={item.kind}
            options={options.filter(
              ([kind]) =>
                kind === item.kind || !sections.some((s) => s.kind === kind),
            )}
            change={(kind) => {
              setSections(
                sections.map((row, i) =>
                  i === index
                    ? { ...row, kind: kind as typeof item.kind }
                    : row,
                ),
              );
            }}
          />
          <Text
            name={`sections.${String(index)}.title`}
            dir="auto"
            label={t("discoveryFields.policySectionTitle", {
              defaultValue: "Policy section title",
            })}
            value={item.title}
            change={(title) => {
              setSections(
                sections.map((row, i) =>
                  i === index ? { ...row, title } : row,
                ),
              );
            }}
          />
          <Text
            name={`sections.${String(index)}.text`}
            dir="auto"
            label={t("discoveryFields.policySectionText", {
              defaultValue: "Policy section text",
            })}
            value={item.text}
            multiline
            help={t("discoveryFields.2010000CharactersOfApprovedPlainText", {
              defaultValue: "20–10,000 characters of approved plain text.",
            })}
            change={(text) => {
              setSections(
                sections.map((row, i) =>
                  i === index ? { ...row, text } : row,
                ),
              );
            }}
          />
          <RowButton
            small
            onClick={() => {
              setSections(sections.filter((_, i) => i !== index));
            }}
          >
            {t("discoveryFields.removeSection", {
              defaultValue: "Remove policy section {{index}}",
              index: formatNumber(index + 1),
            })}
          </RowButton>
        </fieldset>
      ))}
      <RowButton
        disabled={sections.length >= 8}
        onClick={() => {
          const next = options.find(
            ([kind]) => !sections.some((s) => s.kind === kind),
          );
          if (next)
            setSections([
              ...sections,
              {
                kind: next[0],
                title: "",
                text: "",
                editor_id: crypto.randomUUID(),
              },
            ]);
        }}
      >
        {t("discoveryFields.addPolicySection", {
          defaultValue: "Add policy section",
        })}
      </RowButton>
      <input
        type="hidden"
        name="sections"
        value={JSON.stringify(
          sections.map((item) => ({
            kind: item.kind,
            title: item.title,
            text: item.text,
          })),
        )}
      />
    </section>
  );
}
