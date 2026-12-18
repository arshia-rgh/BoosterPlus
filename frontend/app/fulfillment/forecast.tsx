import { createTranslator, type Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { ActionFields, requireText } from "../ui/action-fields";
import { LocalTime } from "../ui/local-time";
import { useState } from "react";
import { z } from "../validation";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import {
  forecastPreviewSchema,
  workSchema,
  type Forecast,
  type Work,
} from "./model";
import { formatTimeRange, useTimeZone } from "../ui/format";

export function ForecastRange({ forecast }: { forecast: Forecast }) {
  const { t, locale, i18n } = useI18n("fulfillment");
  // R-006: each window is one range, the zone once and only when it is not
  // the viewer's. The viewer's zone comes from the SSR-safe hook.
  const viewerZone = useTimeZone();
  const range = (start: string, end: string) =>
    formatTimeRange(start, end, {
      timeZone: forecast.zone,
      viewerZone,
      locale,
    });
  return (
    <div>
      <p>
        {t("fulfillment:forecast.startWindow", {
          defaultValue: "Estimated start window: {{range}}",
          range: range(forecast.start_earliest, forecast.start_latest),
        })}
      </p>
      <p>
        {t("fulfillment:forecast.finishWindow", {
          defaultValue: "Estimated finish window: {{range}}",
          range: range(forecast.finish_earliest, forecast.finish_latest),
        })}
      </p>
      <p>
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="fulfillment:forecast.operatingZoneRich"
          defaults="Operating zone: {{zone}}. Calculated <time/> using rule {{rule}}. Continued availability and required game access are necessary. Accepted delivery terms remain unchanged."
          components={{ time: <LocalTime value={forecast.calculated_at} /> }}
          values={{ zone: forecast.zone, rule: forecast.rule }}
        />
      </p>
    </div>
  );
}
export default function ForecastControls({
  work,
  reload,
}: {
  work: Work;
  reload: () => void;
}) {
  const { t } = useI18n("fulfillment");
  const [preview, setPreview] = useState<z.infer<
      typeof forecastPreviewSchema
    > | null>(null),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function calculate() {
    setBusy(true);
    setError(null);
    setPreview(null);
    try {
      setPreview(
        await post(
          `/admin/fulfillment/${work.order_id}/forecast/preview`,
          {},
          forecastPreviewSchema,
        ),
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  async function apply() {
    if (!preview?.forecast) return;
    setBusy(true);
    setError(null);
    try {
      requireText("note", note, undefined, undefined, t);
      await post(
        `/admin/fulfillment/${work.order_id}/forecast/apply`,
        {
          version: work.version,
          order_version: work.order_version,
          basis: preview.basis,
          calculated_at: preview.forecast.calculated_at,
          note,
        },
        workSchema,
      );
      setPreview(null);
      setNote("");
      reload();
    } catch (cause) {
      setError(cause);
      if (!(cause instanceof APIError) || !cause.issues.length)
        setPreview(null);
      if (cause instanceof APIError && cause.status === 409) reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <section className="catalog-section">
        <h3>
          {t("forecast.calculateDeliveryRange", {
            defaultValue: "Calculate delivery range",
          })}
        </h3>
        <p>
          {t("forecast.reviewARangeFromThePurchasedRules", {
            defaultValue:
              "Review a range from the purchased rules, current assigned queue and confirmed sessions. Apply within ten minutes. If confirmation is needed, verify here with an authenticator or email code. Changes require a fresh preview.",
          })}
        </p>
        <ErrorNotice error={error} />
        <Action
          variant="secondary"
          disabled={busy}
          onClick={() => {
            void calculate();
          }}
        >
          {t("forecast.calculateDeliveryForecast", {
            defaultValue: "Calculate delivery forecast",
          })}
        </Action>
        {preview && (
          <div role="status">
            <p>
              {preview.status === "needs_review"
                ? t("fulfillment:copy.needsReview", {
                    defaultValue: "Needs review. ",
                  })
                : t("fulfillment:copy.readyForReview", {
                    defaultValue: "Ready for review. ",
                  })}
              {forecastReason(preview.reason, t)}
            </p>
            {preview.forecast && (
              <>
                <ForecastRange forecast={preview.forecast} />
                <Text
                  name="note"
                  label={t("forecast.deliveryEstimateReason", {
                    defaultValue: "Delivery estimate reason",
                  })}
                  value={note}
                  change={setNote}
                  multiline
                />
                <Action
                  variant="primary"
                  disabled={busy}
                  onClick={() => {
                    void apply();
                  }}
                >
                  {t("forecast.applyDeliveryForecast", {
                    defaultValue: "Apply delivery forecast",
                  })}
                </Action>
              </>
            )}
          </div>
        )}
      </section>
    </ActionFields>
  );
}

export function forecastReason(
  value: string,
  t: Translator = createTranslator("en"),
): string {
  switch (value) {
    case "Automatic ranges apply to queued, unstarted work. Review remaining work and use a manual estimate.":
      return t("fulfillment:forecastReason.reason0", {
        defaultValue:
          "Automatic ranges apply to queued, unstarted work. Review remaining work and use a manual estimate.",
      });
    case "The purchased release has no matching delivery rule. Review and enter a manual estimate.":
      return t("fulfillment:forecastReason.reason1", {
        defaultValue:
          "The purchased release has no matching delivery rule. Review and enter a manual estimate.",
      });
    case "The customer has not added all the required order details yet.":
      return t("fulfillment:forecastReason.reason2", {
        defaultValue:
          "The customer has not added all the required order details yet.",
      });
    case "The assigned queue exceeds the forecast limit; staff review is required.":
      return t("fulfillment:forecastReason.reason3", {
        defaultValue:
          "The assigned queue exceeds the forecast limit; staff review is required.",
      });
    case "The declared calendar or confirmed sessions cannot support the range within 90 days. Review availability and clock changes.":
      return t("fulfillment:forecastReason.reason4", {
        defaultValue:
          "The declared calendar or confirmed sessions cannot support the range within 90 days. Review availability and clock changes.",
      });
    case "Operational estimate, conditional on continued availability and required game access. Accepted delivery terms remain unchanged.":
      return t("fulfillment:forecastReason.reason5", {
        defaultValue:
          "Operational estimate, conditional on continued availability and required game access. Accepted delivery terms remain unchanged.",
      });
    default:
      return value;
  }
}
