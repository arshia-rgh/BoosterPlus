import { useI18n } from "../i18n/provider";
import { joinSeparators } from "../ui/separators";
import { useState } from "react";
import { LocalTime } from "../ui/local-time";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { command } from "../identity/api";
import { useResource } from "../orders/resource";
const schema = z.object({
  deliveries: z.array(
    z.object({
      id: z.string(),
      state: z.string(),
      attempts: z.number(),
      last_error: z.string(),
      created_at: z.string(),
    }),
  ),
});
export default function Deliveries() {
  const { t, formatNumber } = useI18n("support");
  const resource = useResource("/admin/notifications/deliveries", schema),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  async function retry(id: string) {
    setBusy(true);
    setError(null);
    try {
      await command(`/admin/notifications/deliveries/${id}/retry`);
      resource.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="catalog-section">
      <h2>
        {t("deliveries.activityEmailDelivery", {
          defaultValue: "Activity email delivery",
        })}
      </h2>
      <p>
        {t("deliveries.upTo50RecentPendingOrFailed", {
          defaultValue:
            "Up to 50 recent pending or failed deliveries. If a retry needs confirmation, verify here with an authenticator or email code. An email provider may have accepted a delivery before a timeout; retries can produce duplicate emails.",
        })}
      </p>
      <Action variant="secondary" onClick={resource.reload}>
        {t("deliveries.refreshDeliveries", {
          defaultValue: "Refresh deliveries",
        })}
      </Action>
      <ErrorNotice error={resource.error ?? error} />
      {resource.data?.deliveries.length === 0 && (
        <p>
          {t("deliveries.noPendingOrFailedActivityEmails", {
            defaultValue: "No pending or failed activity emails.",
          })}
        </p>
      )}
      <ul className="order-list">
        {resource.data?.deliveries.map((delivery) => (
          <li key={delivery.id}>
            <span>
              {joinSeparators(
                t("support:deliveries.state", {
                  defaultValue: "{{state}} · {{attempts}} attempts · ",
                  state:
                    delivery.state === "failed"
                      ? t("support:deliveries.failed", {
                          defaultValue: "Failed",
                        })
                      : t("support:deliveries.pending", {
                          defaultValue: "Pending",
                        }),
                  attempts: formatNumber(delivery.attempts),
                }) +
                  (delivery.last_error ||
                    t("support:copy.noRecordedFailure", {
                      defaultValue: "No recorded failure",
                    })),
              )}
            </span>
            <time dateTime={delivery.created_at}>
              <LocalTime value={delivery.created_at} />
            </time>
            {delivery.state === "failed" && (
              <Action disabled={busy} onClick={() => void retry(delivery.id)}>
                {t("deliveries.retryDelivery", {
                  defaultValue: "Retry delivery",
                })}
              </Action>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
