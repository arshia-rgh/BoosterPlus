import { useI18n } from "../i18n/provider";
import { Check, NumberInput } from "./controls";
import { useRef, useEffect } from "react";
import type { MetricPolicy } from "./discovery-model";

export default function MetricPolicyEditor({
  value,
  change,
  path = "discovery.metrics",
}: {
  path?: string;
  value: MetricPolicy | undefined;
  change: (value: MetricPolicy | undefined) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const retained = useRef(value);
  // Site content shows it right under the page's h1, the catalog under an h2.
  const home = path === "metrics";
  const Heading = home ? "h2" : "h3";
  useEffect(() => {
    if (value) retained.current = value;
  }, [value]);
  return (
    <section
      aria-label={t("metricPolicyEditor.publicStatisticsPolicy", {
        defaultValue: "Public statistics policy",
      })}
    >
      <Heading className={home ? "staff-label" : undefined}>
        {t("metricPolicyEditor.publicStatistics", {
          defaultValue: "Public statistics",
        })}
      </Heading>
      <p>
        {home
          ? t("metricPolicyEditor.theHomepageCanShowRoundedMilestonesFor", {
              defaultValue:
                "The homepage can show rounded milestones for completed orders and customers served. Each measure must meet the minimum sample on its own. Catalog figures are reported separately.",
            })
          : t("metricPolicyEditor.thisPolicyControlsTheOriginalGameActivity", {
              defaultValue:
                "This policy controls the original game activity feed. The game overview shows figures from its published catalog.",
            })}
      </p>
      <Check
        label={t(
          "metricPolicyEditor.allowSourceBasedPublicStatisticsAfterPublication",
          {
            defaultValue:
              "Allow source-based public statistics after publication",
          },
        )}
        value={value != null}
        change={(enabled) => {
          change(
            enabled
              ? (retained.current ?? {
                  window_days: 30,
                  minimum_sample: 20,
                  maximum_age_seconds: 300,
                })
              : undefined,
          );
        }}
      />
      {value && (
        <fieldset>
          <legend>
            {t("metricPolicyEditor.reviewTheReportingPolicy", {
              defaultValue: "Review the reporting policy",
            })}
          </legend>
          <p>
            {t(
              "metricPolicyEditor.reviewTheseSuggestedSettingsBeforePublishingReporting",
              {
                defaultValue:
                  "Review these suggested settings before publishing. Reporting period: 1–366 days; minimum sample: 5–1,000,000 records; maximum age: 30–86,400 seconds.",
              },
            )}
          </p>
          <div className="catalog-grid">
            <NumberInput
              name={`${path}.window_days`}
              label={t("metricPolicyEditor.reportingPeriodDays", {
                defaultValue: "Reporting period (days)",
              })}
              value={value.window_days}
              change={(window_days) => {
                change({ ...value, window_days });
              }}
            />
            <NumberInput
              name={`${path}.minimum_sample`}
              label={t("metricPolicyEditor.minimumEligibleRecords", {
                defaultValue: "Minimum eligible records",
              })}
              value={value.minimum_sample}
              change={(minimum_sample) => {
                change({ ...value, minimum_sample });
              }}
            />
            <NumberInput
              name={`${path}.maximum_age_seconds`}
              label={t("metricPolicyEditor.maximumAgeSeconds", {
                defaultValue: "Maximum age (seconds)",
              })}
              value={value.maximum_age_seconds}
              change={(maximum_age_seconds) => {
                change({ ...value, maximum_age_seconds });
              }}
            />
          </div>
        </fieldset>
      )}
    </section>
  );
}
