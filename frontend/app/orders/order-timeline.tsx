import { useState } from "react";
import { Action, ErrorNotice } from "../catalog/controls";
import { stateOption } from "./model";
import {
  activitySentence,
  eventUpdate,
  relativeTime,
  whoLabel,
} from "./order-activity";
import { shortDateTime, type Role } from "./order-clarity";
import type { OrderActivity } from "./order-work";

const firstPage = 5;

/** Every event in plain words, newest first. Status changes stand out. */
export function OrderTimeline({
  activity,
  viewer,
}: {
  activity: OrderActivity;
  viewer: Role;
}) {
  const [all, setAll] = useState(false);
  const newest = [...activity.events].reverse().map(eventUpdate);
  const shown = all ? newest : newest.slice(0, firstPage);
  return (
    <section className="catalog-section order-timeline-section">
      <h2>Order timeline</h2>
      <ErrorNotice error={activity.error} />
      {!!activity.error && (
        <Action onClick={activity.reload}>Try loading activity again</Action>
      )}
      {activity.loading && !newest.length && (
        <p role="status">Loading order activity…</p>
      )}
      {!activity.loading && !activity.error && !newest.length && (
        <p>Nothing has happened on this order yet.</p>
      )}
      {!!shown.length && (
        <ol className="order-timeline">
          {shown.map((update, index) => {
            const who = whoLabel(viewer, update.byKind, update.byLabel);
            const when = (
              <>
                {who} ·{" "}
                <time dateTime={update.at}>{shortDateTime(update.at)}</time> ·{" "}
                {relativeTime(update.at)}
              </>
            );
            if (update.from && update.to)
              return (
                <li key={`${update.at}:${String(index)}`} data-status="true">
                  <p className="order-timeline-status">
                    Status changed: {stateOption(update.from)} →{" "}
                    {stateOption(update.to)}
                  </p>
                  {update.note && (
                    <p className="preserve-lines">{update.note}</p>
                  )}
                  <p className="order-timeline-when">{when}</p>
                </li>
              );
            return (
              <li key={`${update.at}:${String(index)}`}>
                <p className="order-timeline-minor preserve-lines">
                  {update.action === "handoff_updated" && update.note
                    ? update.note
                    : update.note
                      ? `${activitySentence(update.action)}: ${update.note}`
                      : activitySentence(update.action)}
                </p>
                <p className="order-timeline-when">{when}</p>
              </li>
            );
          })}
        </ol>
      )}
      {!all && newest.length > firstPage && (
        <Action
          variant="secondary"
          onClick={() => {
            setAll(true);
          }}
        >
          Show earlier
        </Action>
      )}
    </section>
  );
}
