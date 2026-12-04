import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RelativeTime } from "../ui/local-time";
import "../ui/secondary.css";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { command } from "../identity/api";
import { activePortal } from "../identity/portal";
import { activityReadEvent } from "../account/activity-count";
import { useResource } from "../orders/resource";
import { moneyText } from "../ui/money-text";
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
function noticeFallbacks(t: Translator) {
  return new Map([
    [
      "review_customer",
      t("support:copy.purchaseReviewUpdated", {
        defaultValue: "Purchase review updated",
      }),
    ],
    [
      "submission_seller",
      t("support:copy.accountSubmissionUpdated", {
        defaultValue: "Account submission updated",
      }),
    ],
    [
      "order_customer",
      t("support:copy.orderUpdated", { defaultValue: "Order updated" }),
    ],
    [
      "order_staff",
      t("support:copy.orderUpdated", { defaultValue: "Order updated" }),
    ],
    [
      "order_admin",
      t("support:copy.orderUpdated", { defaultValue: "Order updated" }),
    ],
    [
      "booking_customer",
      t("support:copy.sessionBookingUpdated", {
        defaultValue: "Session booking updated",
      }),
    ],
    [
      "booking_staff",
      t("support:copy.sessionBookingUpdated", {
        defaultValue: "Session booking updated",
      }),
    ],
  ]);
}
/** The same short reference the order page uses in its heading. */
function orderReference(href: string, t: Translator) {
  const id = /\/orders\/([^/?#]+)/.exec(href)?.[1];
  return id
    ? t("support:notifications.orderReference", {
        defaultValue: "\u00a0· Order {{id}}",
        id: id.slice(0, 8),
      })
    : "";
}
export default function Notifications() {
  const { t } = useI18n("support");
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
  useRefreshOnReturn(resource.reload);
  // R-016: one "Mark all read" for the notices on this page, through the
  // existing per-notice read call (there is no bulk endpoint).
  async function readAll(ids: string[]) {
    setBusy(true);
    setError(null);
    try {
      for (const id of ids) await command(`/me/notifications/${id}/read`);
      window.dispatchEvent(new Event(activityReadEvent));
    } catch (cause) {
      setError(cause);
    } finally {
      resource.reload();
      setBusy(false);
    }
  }
  const unread =
    resource.data?.notifications.filter((notice) => !notice.read) ?? [];
  return (
    <section>
      <p>
        <Link to={`${root}/account/preferences`}>
          {t("notifications.manageEmailPreferences", {
            defaultValue: "Manage email preferences",
          })}
        </Link>
        {t("support:notifications.emailOffNote", {
          defaultValue: ". Updates still appear here when email is off.",
        })}
      </p>
      <ErrorNotice error={resource.error ?? error} />
      {!resource.data ? (
        resource.loading ? (
          <p role="status">
            {t("support:copy.loadingActivity", {
              defaultValue: "Loading activity…",
            })}
          </p>
        ) : (
          <p role="status">
            {t("support:notifications.loadFailed", {
              defaultValue: "We couldn’t load your activity.",
            })}{" "}
            <Action variant="secondary" onClick={resource.reload}>
              {t("common:retry", { defaultValue: "Try again" })}
            </Action>
          </p>
        )
      ) : (
        <>
          {resource.data.notifications.length === 0 && (
            <p>
              {t("notifications.noActivityNoticesYet", {
                defaultValue: "No activity notices yet.",
              })}
            </p>
          )}
          {unread.length > 0 && (
            <div className="activity-actions">
              <Action
                variant="secondary"
                disabled={busy || resource.loading}
                onClick={() => void readAll(unread.map((notice) => notice.id))}
              >
                {busy
                  ? t("support:notifications.markingAllRead", {
                      defaultValue: "Marking as read…",
                    })
                  : t("support:notifications.markAllRead", {
                      defaultValue: "Mark all read",
                    })}
              </Action>
            </div>
          )}
          <ul className="activity-list">
            {resource.data.notifications.map((notice) => (
              <li key={notice.id} data-unread={!notice.read}>
                <Link
                  className="activity-row"
                  data-unread={!notice.read}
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
                  <span className="activity-dot" aria-hidden="true" />
                  <span className="activity-label">
                    {/* R23 (D1): an amount in a label takes the money style. */}
                    {moneyText(
                      notice.label
                        ? fixedNotice(notice.label, t)
                        : (noticeFallbacks(t).get(notice.kind) ??
                            t("support:copy.newSupportReply", {
                              defaultValue: "New support reply",
                            })),
                    )}
                    {staff && orderReference(notice.href, t)}
                    {!notice.read && (
                      <span className="sr-only">
                        {t("support:notifications.unreadSuffix", {
                          defaultValue: ", unread",
                        })}
                      </span>
                    )}
                  </span>
                  {/* A notification feed: relative under 24 h (R-006). */}
                  <RelativeTime value={notice.created_at} />
                </Link>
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
              {t("notifications.nextNotices", { defaultValue: "Next notices" })}
            </Link>
          )}
        </>
      )}
      {params.get("after") && (
        <Link to={`${root}/notifications`}>
          {t("notifications.newestActivity", {
            defaultValue: "Newest activity",
          })}
        </Link>
      )}
    </section>
  );
}

/** Only fixed backend notification labels are translated; unknown content is preserved. */
export function fixedNotice(value: string, t: Translator): string {
  switch (value) {
    case "Account submission updated":
      return t("support:notices.label0", {
        defaultValue: "Account submission updated",
      });
    case "An order needs your review":
      return t("support:notices.label1", {
        defaultValue: "An order needs your review",
      });
    case "Booster accepted the pay":
      return t("support:notices.label2", {
        defaultValue: "Booster accepted the pay",
      });
    case "Booster declined the pay":
      return t("support:notices.label3", {
        defaultValue: "Booster declined the pay",
      });
    case "Booster put an order on hold":
      return t("support:notices.label4", {
        defaultValue: "Booster put an order on hold",
      });
    case "Customer answered the sign-in form":
      return t("support:notices.label5", {
        defaultValue: "Customer answered the sign-in form",
      });
    case "Customer suggested a play time":
      return t("support:notices.label6", {
        defaultValue: "Customer suggested a play time",
      });
    case "More work is needed on your order":
      return t("support:notices.label7", {
        defaultValue: "More work is needed on your order",
      });
    case "New activity":
      return t("support:notices.label8", { defaultValue: "New activity" });
    case "New message in your order chat":
      return t("support:notices.label9", {
        defaultValue: "New message in your order chat",
      });
    case "New pay offer to review":
      return t("support:notices.label10", {
        defaultValue: "New pay offer to review",
      });
    case "New support reply":
      return t("support:notices.label11", {
        defaultValue: "New support reply",
      });
    case "Order updated":
      return t("support:notices.label12", { defaultValue: "Order updated" });
    case "PLAYORA support paused your order":
      return t("support:notices.label13", {
        defaultValue: "PLAYORA support paused your order",
      });
    case "Purchase review updated":
      return t("support:notices.label14", {
        defaultValue: "Purchase review updated",
      });
    case "Session booking updated":
      return t("support:notices.label15", {
        defaultValue: "Session booking updated",
      });
    case "The customer suggested a play time":
      return t("support:notices.label16", {
        defaultValue: "The customer suggested a play time",
      });
    case "Work sent for your approval":
      return t("support:notices.label17", {
        defaultValue: "Work sent for your approval",
      });
    case "You have a new order":
      return t("support:notices.label18", {
        defaultValue: "You have a new order",
      });
    case "You have a new pay offer":
      return t("support:notices.label19", {
        defaultValue: "You have a new pay offer",
      });
    case "Your assigned order was updated":
      return t("support:notices.label20", {
        defaultValue: "Your assigned order was updated",
      });
    case "Your final pay was set":
      return t("support:notices.label21", {
        defaultValue: "Your final pay was set",
      });
    case "Your pay was released":
      return t("support:notices.label22", {
        defaultValue: "Your pay was released",
      });
    case "Your play session was confirmed":
      return t("support:notices.label23", {
        defaultValue: "Your play session was confirmed",
      });
    case "Your work was approved":
      return t("support:notices.label24", {
        defaultValue: "Your work was approved",
      });
    default:
      return value;
  }
}
