import { useEffect, useState } from "react";
import { calendarRange } from "./calendar-range";
import "./booster.css";
import { Link } from "../portal-router";
import { z } from "../validation";
import { Action } from "../catalog/controls";
import { RegionError } from "../ui/feedback";
import { useResource } from "../orders/resource";
import { formatDate, localZone } from "../ui/format";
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
export function sessionTime(instant: string, zone: string) {
  return formatDate(instant, {
    style: "session",
    timeZone: zone,
    viewerZone: localZone(),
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
      aria-label={compact ? "Next confirmed session" : "Session agenda"}
    >
      <h2>{compact ? "Next session" : "Upcoming sessions"}</h2>
      {!compact && (
        <p>
          Proposals need your response. A proposed time is not a confirmed
          booking.
        </p>
      )}
      {resource.error && !resource.data ? (
        // R-017: one region error with "Try again", never a standing refresh.
        <RegionError
          error={resource.error}
          message="We couldn’t load your sessions."
          retry={resource.reload}
          busy={resource.loading}
        />
      ) : (
        !resource.data && <p role="status">Loading sessions…</p>
      )}
      {rows && !rows.length && (
        <p>
          {compact
            ? "No upcoming confirmed session."
            : "No upcoming sessions on this page."}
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
                ),
              )}
            </time>
          </p>
          <p className="booster-next-session-meta">
            {rows[0].game} · Play together
          </p>
          <Link
            to={`/booster/orders/${rows[0].order_id}?section=sessions`}
            state={{ assignmentOrigin: "overview" }}
          >
            View assignment{" "}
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
                  {item.state === "confirmed" ? "Confirmed" : "Response needed"}
                </ListPill>
                <p>
                  <time dateTime={item.starts_at}>
                    {calendarRange(item.starts_at, item.ends_at, item.timezone)}
                  </time>
                </p>
                <small>Play together</small>
                <Link
                  to={`/booster/orders/${item.order_id}?section=sessions`}
                  state={{ assignmentOrigin: "calendar" }}
                >
                  View assignment {item.order_id.slice(0, 8)}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="catalog-actions">
        {compact ? (
          <Link to="/booster/calendar">Calendar & availability</Link>
        ) : (
          <>
            {after && (
              <Action
                onClick={() => {
                  setAfter("");
                }}
              >
                Earliest sessions
              </Action>
            )}
            {resource.data?.next && (
              <Action
                onClick={() => {
                  setAfter(resource.data?.next ?? "");
                }}
              >
                More sessions
              </Action>
            )}
          </>
        )}
      </div>
    </section>
  );
}
