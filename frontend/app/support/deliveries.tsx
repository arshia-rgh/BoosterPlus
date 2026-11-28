import { joinSeparators } from "../ui/separators";
import { pillText } from "../ui/list-rows";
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
      <h2>Activity email delivery</h2>
      <p>
        Up to 50 recent pending or failed deliveries. If a retry needs
        confirmation, verify here with an authenticator or email code. An email
        provider may have accepted a delivery before a timeout; retries can
        produce duplicate emails.
      </p>
      <Action variant="secondary" onClick={resource.reload}>
        Refresh deliveries
      </Action>
      <ErrorNotice error={resource.error ?? error} />
      {resource.data?.deliveries.length === 0 && (
        <p>No pending or failed activity emails.</p>
      )}
      <ul className="order-list">
        {resource.data?.deliveries.map((delivery) => (
          <li key={delivery.id}>
            <span>
              {joinSeparators(
                [
                  pillText(delivery.state),
                  `${String(delivery.attempts)} attempts`,
                  delivery.last_error || "No recorded failure",
                ].join(" · "),
              )}
            </span>
            <time dateTime={delivery.created_at}>
              <LocalTime value={delivery.created_at} />
            </time>
            {delivery.state === "failed" && (
              <Action disabled={busy} onClick={() => void retry(delivery.id)}>
                Retry delivery
              </Action>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
