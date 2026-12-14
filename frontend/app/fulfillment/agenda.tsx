import { formatDate } from "../i18n/date";
import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { useEffect, useState } from "react";
import { calendarRange } from "./calendar-range";
import "./booster.css";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Card } from "../ui/primitives/surfaces";
import "./pro-work.css";
import { RegionError } from "../ui/feedback";
import { useResource } from "../orders/resource";
import { useTimeZone } from "../ui/format";
import { ListPill } from "../ui/list-rows";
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
/**
 * Upcoming sessions on the Pro calendar: confirmed sessions and proposals
 * that need the booster's answer, each leading to its assignment.
 */
export default function Agenda({ onSettled }: { onSettled?: () => void }) {
  const { t, locale } = useI18n("fulfillment");
  const viewerZone = useTimeZone();
  const [after, setAfter] = useState("");
  const resource = useResource(
    `/booster/calendar/sessions?${new URLSearchParams({ after, state: "" }).toString()}`,
    agendaSchema,
  );
  // R-013: the list re-reads on focus and visibility.
  useRefreshOnReturn(resource.reload);
  const answered = !!resource.data || !!resource.error;
  useEffect(() => {
    if (answered) onSettled?.();
  }, [answered, onSettled]);
  const rows = resource.data?.items;
  return (
    <Card>
      <div className="work-card-head">
        <div>
          <h2>
            {t("fulfillment:copy.upcomingSessions", {
              defaultValue: "Upcoming sessions",
            })}
          </h2>
          <p>
            {t(
              "fulfillment:copy.proposalsNeedYourResponseAProposedTimeIsNotAConfirmedBooking",
              {
                defaultValue:
                  "Proposals need your response. A proposed time is not a confirmed booking.",
              },
            )}
          </p>
        </div>
      </div>
      {resource.error && !resource.data ? (
        // R-017: one region error with "Try again".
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
          <p role="status" className="work-muted work-small">
            {t("fulfillment:copy.loadingSessions", {
              defaultValue: "Loading sessions…",
            })}
          </p>
        )
      )}
      {rows && !rows.length && (
        <p className="work-muted">
          {t("fulfillment:copy.noUpcomingSessionsOnThisPage", {
            defaultValue: "No upcoming sessions on this page.",
          })}
        </p>
      )}
      {!!rows?.length && (
        <ul className="work-rows">
          {rows.map((item) => (
            <li key={item.id} className="work-row">
              <span className="work-row-text">
                <time
                  className="work-row-title tabular"
                  dateTime={item.starts_at}
                >
                  {calendarRange(
                    item.starts_at,
                    item.ends_at,
                    item.timezone,
                    locale,
                    viewerZone,
                  )}
                </time>
                <span className="work-subtle work-small">
                  {item.game} ·{" "}
                  {t("fulfillment:agenda.playTogether", {
                    defaultValue: "Play together",
                  })}
                </span>
                <Link
                  className="ui-link work-small"
                  to={`/booster/orders/${item.order_id}?section=sessions`}
                  state={{ assignmentOrigin: "calendar" }}
                >
                  {t("fulfillment:agenda.viewAssignment", {
                    defaultValue: "View assignment",
                  })}{" "}
                  <span className="mono">{item.order_id.slice(0, 8)}</span>
                </Link>
              </span>
              <span className="work-row-end">
                <ListPill tone={item.state === "confirmed" ? "done" : "action"}>
                  {item.state === "confirmed"
                    ? t("fulfillment:copy.confirmed", {
                        defaultValue: "Confirmed",
                      })
                    : t("fulfillment:copy.responseNeeded", {
                        defaultValue: "Response needed",
                      })}
                </ListPill>
              </span>
            </li>
          ))}
        </ul>
      )}
      {(after || resource.data?.next) && (
        <div className="work-pager">
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            disabled={!after}
            onClick={() => {
              setAfter("");
            }}
          >
            {t("agenda.earliestSessions", {
              defaultValue: "Earliest sessions",
            })}
          </button>
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            disabled={!resource.data?.next}
            onClick={() => {
              setAfter(resource.data?.next ?? "");
            }}
          >
            {t("agenda.moreSessions", { defaultValue: "More sessions" })}
          </button>
        </div>
      )}
    </Card>
  );
}
