import "../ui/secondary.css";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { command } from "../identity/api";
import { activePortal } from "../identity/portal";
import { activityReadEvent } from "../account/activity-count";
import { useResource } from "../orders/resource";
import { z } from "../validation";
// Each notice brings its own fixed text. Older rows without one still read well.
const noticesSchema = z.object({
  notifications: z.array(
    z.object({
      id: z.string(),
      kind: z.string(),
      href: z.string().startsWith("/"),
      read: z.boolean(),
      created_at: z.string(),
      label: z.string().default(""),
    }),
  ),
  next: z.string(),
});
const fallbackLabels = new Map([
  ["review_customer", "Purchase review updated"],
  ["submission_seller", "Account submission updated"],
  ["order_customer", "Order updated"],
  ["order_staff", "Order updated"],
  ["order_admin", "Order updated"],
  ["booking_customer", "Session booking updated"],
  ["booking_staff", "Session booking updated"],
]);
/** The same short reference the order page uses in its heading. */
function orderReference(href: string) {
  const id = /\/orders\/([^/?#]+)/.exec(href)?.[1];
  return id ? ` · Order ${id.slice(0, 8)}` : "";
}
export default function Notifications() {
  const portal = activePortal();
  // Each workspace has its own activity page and preferences.
  const root = portal === "customer" ? "" : `/${portal}`;
  const staff = portal !== "customer";
  const navigate = useNavigate();
  const opening = useRef(false);
  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  const [params] = useSearchParams(),
    resource = useResource(
      "/me/notifications?after=" +
        encodeURIComponent(params.get("after") ?? ""),
      noticesSchema,
    ),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false);
  async function read(id: string) {
    setBusy(true);
    setError(null);
    try {
      await command(`/me/notifications/${id}/read`);
      window.dispatchEvent(new Event(activityReadEvent));
      resource.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <p>
        <Link to={`${root}/account/preferences`}>Manage email preferences</Link>
        . Updates stay here when email is disabled.
      </p>
      <Action
        variant="secondary"
        disabled={resource.loading}
        onClick={resource.reload}
      >
        Refresh activity
      </Action>
      <ErrorNotice error={resource.error ?? error} />
      {!resource.data ? (
        <p role="status">
          {resource.loading
            ? "Loading activity…"
            : "Could not load activity. Use Refresh activity to try again."}
        </p>
      ) : (
        <>
          {resource.data.notifications.length === 0 && (
            <p>No activity notices yet.</p>
          )}
          <ul className="secondary-list activity-list">
            {resource.data.notifications.map((notice) => (
              <li key={notice.id} data-unread={!notice.read}>
                <Link
                  to={notice.href}
                  onClick={(event) => {
                    if (!staff || notice.read) return;
                    const plain =
                      event.button === 0 &&
                      !event.metaKey &&
                      !event.ctrlKey &&
                      !event.shiftKey &&
                      !event.altKey;
                    if (plain && opening.current) {
                      event.preventDefault();
                      return;
                    }
                    // Opening it is reading it. A failed mark just stays unread.
                    const marked = command(
                      `/me/notifications/${notice.id}/read`,
                    )
                      .then(() => {
                        window.dispatchEvent(new Event(activityReadEvent));
                      })
                      .catch(() => undefined);
                    if (!plain) {
                      void marked;
                      return;
                    }
                    // post() abandons a request when the route changes while
                    // it runs, so the mark has to finish before navigating. A
                    // slow one must not make the link feel dead.
                    event.preventDefault();
                    opening.current = true;
                    void Promise.race([
                      marked,
                      new Promise((resolve) => setTimeout(resolve, 1500)),
                    ]).then(() => {
                      // Someone who went elsewhere meanwhile stays there.
                      if (!left.current) void navigate(notice.href);
                    });
                  }}
                >
                  {notice.label ||
                    (fallbackLabels.get(notice.kind) ?? "New support reply")}
                  {staff
                    ? orderReference(notice.href)
                    : ` · ${notice.read ? "Read" : "Unread"}`}
                </Link>
                {staff && (
                  <span className="activity-state">
                    {notice.read ? "Read" : "Unread"}
                  </span>
                )}
                <time dateTime={notice.created_at}>
                  {new Date(notice.created_at).toLocaleString(undefined, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                {!notice.read && (
                  <Action
                    variant="secondary"
                    disabled={busy || resource.loading}
                    onClick={() => void read(notice.id)}
                  >
                    Mark read
                  </Action>
                )}
              </li>
            ))}
          </ul>
          {resource.data.next && (
            <Link
              to={
                `${root}/notifications?after=` +
                encodeURIComponent(resource.data.next)
              }
            >
              Next notices
            </Link>
          )}
        </>
      )}
      {params.get("after") && (
        <Link to={`${root}/notifications`}>Newest activity</Link>
      )}
    </section>
  );
}
