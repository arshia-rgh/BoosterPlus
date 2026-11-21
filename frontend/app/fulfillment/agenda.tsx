import { formatDate, useTimeZone } from "../ui/format";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { calendarRangeParts } from "./calendar-range";
import "./booster.css";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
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
export default function Agenda({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useI18n("fulfillment");
  const viewerZone = useTimeZone();
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/booster/calendar/sessions?${new URLSearchParams({ after, state: compact ? "confirmed" : "" }).toString()}`,
    agendaSchema,
  );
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
              defaultValue: "Your next session",
            })
          : t("fulfillment:copy.upcomingSessions", {
              defaultValue: "Upcoming sessions",
            })}
      </h2>
      <p>
        {compact
          ? t(
              "fulfillment:copy.yourNearestConfirmedSessionForACurrentAssignment",
              {
                defaultValue:
                  "Your nearest confirmed session for a current assignment.",
              },
            )
          : t(
              "fulfillment:copy.proposalsNeedYourResponseAProposedTimeIsNotAConfirmedBooking",
              {
                defaultValue:
                  "Proposals need your response. A proposed time is not a confirmed booking.",
              },
            )}
      </p>
      <ErrorNotice error={resource.error} />
      {!resource.data && (
        <p role="status">
          {resource.loading
            ? t("fulfillment:copy.loadingSessions", {
                defaultValue: "Loading sessions…",
              })
            : t(
                "fulfillment:copy.sessionsCouldNotBeLoadedRefreshToCheckYourSchedule",
                {
                  defaultValue:
                    "Sessions could not be loaded. Refresh to check your schedule.",
                },
              )}
        </p>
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
      <ul className="availability-windows">
        {rows?.map((item) => {
          const range = calendarRangeParts(
            item.starts_at,
            item.ends_at,
            item.timezone,
            locale,
            viewerZone,
          );
          return (
            <li key={item.id}>
              <div>
                <strong>{item.game}</strong>
                <span className="status">
                  {item.state === "confirmed"
                    ? t("fulfillment:copy.confirmed", {
                        defaultValue: "Confirmed",
                      })
                    : t("fulfillment:copy.responseNeeded", {
                        defaultValue: "Response needed",
                      })}
                </span>
                {range && (
                  <p>
                    <time dateTime={item.starts_at}>{range.start}</time>–
                    <time dateTime={item.ends_at}>{range.end}</time>
                    {range.zone}
                  </p>
                )}
                <small>
                  {t("fulfillment:agenda.playTogether", {
                    defaultValue: "Play together",
                  })}
                </small>
                <Link
                  to={`/booster/orders/${item.order_id}?section=sessions`}
                  state={{
                    assignmentOrigin: compact ? "overview" : "calendar",
                  }}
                >
                  {t("fulfillment:agenda.viewAssignment", {
                    defaultValue: "View assignment",
                  })}{" "}
                  {item.order_id.slice(0, 8)}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="catalog-actions">
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          {t("agenda.refreshSessions", { defaultValue: "Refresh sessions" })}
        </Action>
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
