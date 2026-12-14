import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { ForecastRange } from "./forecast";
import { LocalTime } from "../ui/local-time";
import type { Work } from "./model";

/** Reported progress and delivery timing. Status lives in the order banner. */
export function WorkSummary({
  work,
  customer = false,
  progress = true,
}: {
  work: Work;
  /** R-077: the customer reads plain words, not the staff explanation. */
  customer?: boolean;
  /** The Pro order (card #567) shows progress in its own field and steps. */
  progress?: boolean;
}) {
  const { t, i18n, formatNumber } = useI18n("fulfillment");
  return (
    <div className="work-summary">
      {progress && (
        <>
          <p className="work-progress-label">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="fulfillment:workSummary.reportedRich"
              defaults="Reported progress: <amount>{{percent}}</amount>"
              components={{ amount: <strong /> }}
              values={{
                percent: formatNumber(work.progress / 100, {
                  style: "percent",
                  maximumFractionDigits: 2,
                }),
              }}
            />
          </p>
          <progress
            className="work-progress"
            value={work.progress}
            max={100}
            aria-label={t("workSummary.reportedProgress", {
              defaultValue: "Reported progress",
            })}
          />
        </>
      )}
      {work.forecast && (
        <>
          <ForecastRange forecast={work.forecast} />
          {work.forecast_review && (
            <p role="status">
              {customer
                ? t("fulfillment:workSummary.customerScheduleChanged", {
                    defaultValue:
                      "Your booster’s schedule changed. We’ll confirm a new finish date.",
                  })
                : t(
                    "workSummary.deliveryForecastNeedsReviewExecutionOrAssigned",
                    {
                      defaultValue:
                        "Delivery forecast needs review: execution or assigned capacity changed. The previous range is retained for reference.",
                    },
                  )}
            </p>
          )}
        </>
      )}
      {!work.forecast && work.estimated_start && work.estimated_finish && (
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="fulfillment:workSummary.estimateRich"
            defaults="Current delivery estimate: <start/> – <finish/>. This does not change the accepted agreement."
            components={{
              start: <LocalTime value={work.estimated_start} />,
              finish: <LocalTime value={work.estimated_finish} />,
            }}
          />
        </p>
      )}
    </div>
  );
}
