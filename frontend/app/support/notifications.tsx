import { type Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { RelativeTime } from "../ui/local-time";
import { RegionError } from "../ui/feedback";
import { PortalLoader } from "../ui/loading";
import { Icon, type IconName } from "../ui/icon";
import { useEffect, useRef, useState } from "react";
import { HeaderActions, HeaderLead } from "./header-slots";
import { Link, useNavigate, useSearchParams } from "../portal-router";
import { command } from "../identity/api";
import { activePortal } from "../identity/portal";
import { activityReadEvent } from "../account/activity-count";
import { useResource } from "../orders/resource";
import { announce } from "../ui/primitives/toast";
import { focusHeading } from "../ui/route-focus";
import { moneyText } from "../ui/money-text";
import { z } from "../validation";
import "./activity.css";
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
      // Card #568: the thread's subject, on conversation notices only.
      subject: z.string().optional(),
    }),
  ),
  next: z.string(),
  // Card #659: the portal's unread total, older pages included.
  unread: z.number().int().nonnegative().optional(),
});
type Notice = z.infer<typeof noticesSchema>["notifications"][number];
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
/** The customer board's tile icon for each notice kind. */
function noticeIcon(kind: string): IconName {
  if (kind.startsWith("conversation") || kind.startsWith("coordination"))
    return "chats-circle";
  if (kind.startsWith("review")) return "star";
  if (kind.startsWith("submission")) return "users";
  if (kind.startsWith("booking")) return "calendar-dots";
  return "package";
}
/**
 * The line under a notice (boards: "Order [ORDER-REF]", "Review [REF]",
 * "Submission [REF]", or the conversation's subject). Built only from the
 * notice's own link and subject; nothing else is looked up.
 */
function noticeReference(notice: Notice, t: Translator) {
  if (notice.subject) return notice.subject;
  const id = (pattern: RegExp) =>
    pattern.exec(notice.href)?.[1]?.slice(0, 8) ?? "";
  const order = id(/\/orders\/([^/?#]+)/);
  if (notice.kind === "review_customer" && order)
    return t("support:notifications.reviewReference", {
      defaultValue: "Review {{id}}",
      id: order,
    });
  if (order)
    return t("support:notifications.orderLine", {
      defaultValue: "Order {{id}}",
      id: order,
    });
  const submission = id(/^\/sell\/([^/?#]+)/);
  return submission
    ? t("support:notifications.submissionReference", {
        defaultValue: "Submission {{id}}",
        id: submission,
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
  const [params] = useSearchParams();
  const after = params.get("after") ?? "";
  const resource = useResource(
      "/me/notifications?after=" + encodeURIComponent(after),
      noticesSchema,
    ),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false);
  useRefreshOnReturn(resource.reload);
  const notices = resource.data?.notifications ?? [];
  const unread =
    (resource.data?.unread ?? notices.filter((notice) => !notice.read).length) >
    0;
  // Card #557: one call marks every notice up to the newest one listed here;
  // a notice that arrives meanwhile stays unread.
  async function readAll(upTo: string) {
    setBusy(true);
    setDone(false);
    setError(null);
    try {
      await command(
        "/me/notifications/read-all?up_to=" + encodeURIComponent(upTo),
      );
      window.dispatchEvent(new Event(activityReadEvent));
      // The list may not change (#659: the unread were on older pages) and
      // the button goes away, so show and say it worked and keep focus on the
      // page. Never on a page the person has moved on to.
      if (!left.current) {
        setDone(true);
        announce(
          t("support:notifications.allMarkedRead", {
            defaultValue: "All notices marked as read",
          }),
        );
        focusHeading();
      }
    } catch (cause) {
      setError(cause);
    } finally {
      resource.reload();
      setBusy(false);
    }
  }
  const markAll = () => {
    if (notices[0]) void readAll(notices[0].id);
  };
  const preferences = (
    <Link
      to={`${root}/account/preferences`}
      className={staff ? "btn" : "activity-link"}
      data-variant={staff ? "quiet" : undefined}
    >
      {t("notifications.manageEmailPreferences", {
        defaultValue: "Manage email preferences",
      })}
    </Link>
  );
  const marking = t("support:notifications.markingAllRead", {
    defaultValue: "Marking as read…",
  });
  // "All" is honest only on the newest page: up_to marks this notice and every
  // older one, never the newer ones before it. The unread total counts older
  // pages too, so the button shows while any notice is unread (card #659).
  const markAllButton =
    unread && !after ? (
      staff ? (
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          disabled={busy || resource.loading}
          onClick={markAll}
        >
          {busy ? (
            marking
          ) : (
            <>
              <Icon name="check" size="sm" />
              {t("support:notifications.markAllRead", {
                defaultValue: "Mark all read",
              })}
            </>
          )}
        </button>
      ) : (
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          disabled={busy || resource.loading}
          onClick={markAll}
        >
          {t("support:notifications.markAllRead", {
            defaultValue: "Mark all read",
          })}
        </button>
      )
    ) : null;
  // Staff and booster headers wrap differently per language and width, so
  // Mark all read lands with the list there instead of pushing it down.
  const inList = staff;
  const fallbacks = noticeFallbacks(t);
  return (
    <section className="activity-page" data-portal={portal}>
      {portal === "booster" && (
        <HeaderLead>
          {t("support:notifications.emailOffLead", {
            defaultValue: "Updates still appear here when email is off.",
          })}
        </HeaderLead>
      )}
      <HeaderActions>
        {preferences}
        {!inList && markAllButton}
      </HeaderActions>
      {!staff && busy && (
        <p className="activity-busy" role="status">
          <PortalLoader className="activity-spinner" />
          {marking}
        </p>
      )}
      {/* Seen, not announced: announce() above says it once. Jade, as other
          inline confirmations: green is a status dot only (R-004). */}
      {done && !busy && !unread && !after && (
        <p className="activity-busy activity-done">
          <Icon name="check" size="sm" />
          {t("support:notifications.allMarkedRead", {
            defaultValue: "All notices marked as read",
          })}
        </p>
      )}
      {/* Mark all read lives on the newest page only, and so does its error. */}
      {error !== null && !after && (
        <RegionError
          error={error}
          message={t("support:notifications.markFailed", {
            defaultValue: "We couldn't mark your activity as read.",
          })}
          retry={markAll}
          busy={busy}
        />
      )}
      {!resource.data ? (
        resource.loading ? (
          <p className="activity-card activity-state" role="status">
            {t("support:copy.loadingActivity", {
              defaultValue: "Loading activity…",
            })}
          </p>
        ) : (
          <RegionError
            error={resource.error}
            message={t("support:notifications.loadFailed", {
              defaultValue: "We couldn’t load your activity.",
            })}
            retry={resource.reload}
            busy={resource.loading}
          />
        )
      ) : notices.length === 0 ? (
        <p className="activity-card activity-state">
          {t("notifications.noActivityNoticesYet", {
            defaultValue: "No activity notices yet.",
          })}
        </p>
      ) : (
        <>
          {inList && markAllButton && (
            <div className="activity-toolbar">{markAllButton}</div>
          )}
          <ul
            className="activity-card activity-list"
            data-rail={staff || undefined}
          >
            {notices.map((notice) => {
              const label = notice.label
                ? fixedNotice(notice.label, t)
                : (fallbacks.get(notice.kind) ??
                  t("support:copy.newSupportReply", {
                    defaultValue: "New support reply",
                  }));
              const reference = noticeReference(notice, t);
              return (
                <li key={notice.id} className="activity-item">
                  <Link
                    className="activity-row"
                    data-rail={staff || undefined}
                    data-unread={!notice.read || undefined}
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
                    {staff ? (
                      <span className="activity-dot" aria-hidden="true" />
                    ) : (
                      <span className="activity-tile" aria-hidden="true">
                        <Icon name={noticeIcon(notice.kind)} />
                      </span>
                    )}
                    <span className="activity-text">
                      <span className="activity-label">
                        {/* R23 (D1): an amount in a label takes the money style. */}
                        {moneyText(label)}
                      </span>
                      <span className="activity-meta">
                        {reference && (
                          <>
                            {/* A subject is the customer's own words. */}
                            <bdi>{reference}</bdi>
                            {" · "}
                          </>
                        )}
                        {/* A notification feed: relative under 24 h (R-006). */}
                        <RelativeTime value={notice.created_at} />
                      </span>
                    </span>
                    {!notice.read && (
                      <span className={staff ? "sr-only" : "activity-unread"}>
                        <span className="sr-only">
                          {t("support:notifications.unread", {
                            defaultValue: "Unread",
                          })}
                        </span>
                      </span>
                    )}
                    {staff && (
                      <Icon
                        name="arrow-right"
                        directional
                        className="activity-chevron"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {(after || resource.data?.next) && (
        <nav
          className="activity-pager"
          aria-label={t("support:notifications.pages", {
            defaultValue: "Activity pages",
          })}
        >
          {after ? (
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to={`${root}/notifications`}
            >
              <Icon name="arrow-left" size="sm" directional />
              {t("notifications.newestActivity", {
                defaultValue: "Newest activity",
              })}
            </Link>
          ) : (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              disabled
            >
              <Icon name="arrow-left" size="sm" directional />
              {t("notifications.newestActivity", {
                defaultValue: "Newest activity",
              })}
            </button>
          )}
          {resource.data?.next ? (
            <Link
              className="btn"
              data-variant="secondary"
              data-size="sm"
              to={
                `${root}/notifications?after=` +
                encodeURIComponent(resource.data.next)
              }
            >
              {t("notifications.nextNotices", { defaultValue: "Next notices" })}
              <Icon name="arrow-right" size="sm" directional />
            </Link>
          ) : (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              data-size="sm"
              disabled
            >
              {t("notifications.nextNotices", { defaultValue: "Next notices" })}
              <Icon name="arrow-right" size="sm" directional />
            </button>
          )}
        </nav>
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
