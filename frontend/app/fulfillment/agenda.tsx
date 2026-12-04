import { formatDate } from "../i18n/date";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { useEffect, useState } from "react";
import { calendarRange } from "./calendar-range";
import "./booster.css";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { useResource } from "../orders/resource";
import { useTimeZone } from "../ui/format";
import { ListPill } from "../ui/list-rows";
import { monoFigures } from "../ui/mono-figures";
import { useRefreshOnReturn } from "../ui/refresh-on-return";
const agendaSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      order_id: z.string(),
      game: z.string(),
      starts_at: z.string(),
      ends_at: z.string(),
      timezone: z.string(),
      state: z.enum(["confirmed", "proposed"]),
    }),
  ),
  next: z.string(),
});
/** "Sat 15 Nov, 19:00", with the zone only when it is not the viewer's (R-006). */
export function sessionTime(
  instant: string,
  zone: string,
  locale: Locale = "en",
  viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  return formatDate(instant, {
    locale,
    timeZone: zone,
    style: "session",
    viewerZone,
  });
}
export default function Agenda({
  compact = false,
  onSettled,
}: {
  compact?: boolean;
  /** Called once the sessions have answered (data or error), for R-007. */
  onSettled?: () => void;
}) {
  const { t, locale } = useI18n("fulfillment");
  const viewerZone = useTimeZone();
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/booster/calendar/sessions?${new URLSearchParams({ after, state: compact ? "confirmed" : "" }).toString()}`,
    agendaSchema,
  );
  // R-013: no standing refresh; the list re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  const answered = !!resource.data || !!resource.error;
  useEffect(() => {
    if (answered) onSettled?.();
  }, [answered, onSettled]);
  const rows = compact
    ? resource.data?.items.slice(0, 1)
    : resource.data?.items;
  return (
    <section
      className="account-panel booster-agenda"
      aria-label={
        compact
          ? t("fulfillment:copy.nextConfirmedSession", {
              defaultValue: "Next confirmed session",
            })
          : t("fulfillment:copy.sessionAgenda", {
              defaultValue: "Session agenda",
            })
      }
    >
      <h2>
        {compact
          ? t("fulfillment:copy.yourNextSession", {
              defaultValue: "Next session",
            })
          : t("fulfillment:copy.upcomingSessions", {
              defaultValue: "Upcoming sessions",
            })}
      </h2>
      {!compact && (
        <p>
          {t(
            "fulfillment:copy.proposalsNeedYourResponseAProposedTimeIsNotAConfirmedBooking",
            {
              defaultValue:
                "Proposals need your response. A proposed time is not a confirmed booking.",
            },
          )}
        </p>
      )}
      {resource.error && !resource.data ? (
        // R-017: one region error with "Try again", never a standing refresh.
        <RegionError
          error={resource.error}
          message={t("fulfillment:agenda.loadError", {
            defaultValue: "We couldn’t load your sessions.",
          })}
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : (
        !resource.data && (
          <p role="status">
            {t("fulfillment:copy.loadingSessions", {
              defaultValue: "Loading sessions…",
            })}
          </p>
        )
      )}
      {rows && !rows.length && (
        <p>
          {compact
            ? t("fulfillment:copy.noUpcomingConfirmedSession", {
                defaultValue: "No upcoming confirmed session.",
              })
            : t("fulfillment:copy.noUpcomingSessionsOnThisPage", {
                defaultValue: "No upcoming sessions on this page.",
              })}
        </p>
      )}
      {/* R-094: Today's next session is one block, not a one-item list. */}
      {compact && rows?.[0] && (
        <div className="booster-next-session">
          <p className="booster-next-session-when">
            <time dateTime={rows[0].starts_at}>
              {monoFigures(
                calendarRange(
                  rows[0].starts_at,
                  rows[0].ends_at,
                  rows[0].timezone,
                  locale,
                  viewerZone,
                ),
              )}
            </time>
          </p>
          <p className="booster-next-session-meta">
            {rows[0].game} ·{" "}
            {t("fulfillment:agenda.playTogether", {
              defaultValue: "Play together",
            })}
          </p>
          <Link
            to={`/booster/orders/${rows[0].order_id}?section=sessions`}
            state={{ assignmentOrigin: "overview" }}
          >
            {t("fulfillment:agenda.viewAssignment", {
              defaultValue: "View assignment",
            })}{" "}
            <span className="mono">{rows[0].order_id.slice(0, 8)}</span>
          </Link>
        </div>
      )}
      {!compact && (
        <ul className="availability-windows">
          {rows?.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.game}</strong>
                <ListPill
                  tone={item.state === "confirmed" ? "working" : "action"}
                >
                  {item.state === "confirmed"
                    ? t("fulfillment:copy.confirmed", {
                        defaultValue: "Confirmed",
                      })
                    : t("fulfillment:copy.responseNeeded", {
                        defaultValue: "Response needed",
                      })}
                </ListPill>
                <p>
                  <time dateTime={item.starts_at}>
                    {calendarRange(
                      item.starts_at,
                      item.ends_at,
                      item.timezone,
                      locale,
                      viewerZone,
                    )}
                  </time>
                </p>
                <small>
                  {t("fulfillment:agenda.playTogether", {
                    defaultValue: "Play together",
                  })}
                </small>
                <Link
                  to={`/booster/orders/${item.order_id}?section=sessions`}
                  state={{ assignmentOrigin: "calendar" }}
                >
                  {t("fulfillment:agenda.viewAssignment", {
                    defaultValue: "View assignment",
                  })}{" "}
                  {item.order_id.slice(0, 8)}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="catalog-actions">
        {compact ? (
          <Link to="/booster/calendar">
            {t("agenda.calendarAvailability", {
              defaultValue: "Calendar & availability",
            })}
          </Link>
        ) : (
          <>
            {after && (
              <Action
                onClick={() => {
                  setAfter("");
                }}
              >
                {t("agenda.earliestSessions", {
                  defaultValue: "Earliest sessions",
                })}
              </Action>
            )}
            {resource.data?.next && (
              <Action
                onClick={() => {
                  setAfter(resource.data?.next ?? "");
                }}
              >
                {t("agenda.moreSessions", { defaultValue: "More sessions" })}
              </Action>
            )}
          </>
        )}
      </div>
    </section>
  );
}
