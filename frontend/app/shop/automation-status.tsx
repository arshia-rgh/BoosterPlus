import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import type { PriceReview } from "./model";
import { availabilityLabel } from "../suppliers/status";
import { alertBody, shortTime } from "./price-format";

export function AutomationStatus({
  review,
  body = true,
}: {
  review: PriceReview;
  body?: boolean;
}) {
  const { t, i18n, locale } = useI18n("shop");
  const auto = review.automation;
  if (!auto) return null;
  const pending =
    ["unreleased", "availability_pending"].includes(auto.hold) &&
    auto.issue !== "check_failed";
  return (
    <div className="supplier-status">
      <p className="quiet">
        <strong>
          {pending
            ? t("automationStatus.availabilityCheckPending", {
                defaultValue: "Availability check pending",
              })
            : availabilityLabel(
                auto.availability,
                !!auto.last_success_at || auto.issue === "check_failed",
                t,
              )}
        </strong>
      </p>
      {body && <p>{alertBody(review, t, locale)}</p>}
      <p className="quiet">
        {auto.last_success_at ? (
          pending ? (
            <Trans
              t={t}
              i18n={i18n}
              i18nKey="automationStatus.previousCheckAt"
              defaults="Previous supplier check: <time>{{time}}</time>."
              values={{
                time: shortTime(auto.last_success_at, undefined, locale),
              }}
              components={{ time: <time dateTime={auto.last_success_at} /> }}
            />
          ) : (
            <Trans
              t={t}
              i18n={i18n}
              i18nKey="automationStatus.lastSuccessAt"
              defaults="Last successful check: <time>{{time}}</time>."
              values={{
                time: shortTime(auto.last_success_at, undefined, locale),
              }}
              components={{ time: <time dateTime={auto.last_success_at} /> }}
            />
          )
        ) : (
          t("automationStatus.noSuccessfulCheckRecordedYet", {
            defaultValue: "No successful check recorded yet.",
          })
        )}
        {review.state !== "archived" && auto.next_check_at && (
          <>
            {" "}
            <Trans
              t={t}
              i18n={i18n}
              i18nKey="automationStatus.nextRetryAt"
              defaults="Next retry: <time>{{time}}</time>."
              values={{
                time: shortTime(auto.next_check_at, undefined, locale),
              }}
              components={{ time: <time dateTime={auto.next_check_at} /> }}
            />
          </>
        )}
      </p>
    </div>
  );
}
