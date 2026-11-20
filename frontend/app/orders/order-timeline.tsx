import { useI18n } from "../i18n/provider";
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
  const { t, locale, dir } = useI18n("orders");
  const [all, setAll] = useState(false);
  const newest = [...activity.events]
    .reverse()
    .map((event) => eventUpdate(event, { t, locale }));
  const shown = all ? newest : newest.slice(0, firstPage);
  return (
    <section className="catalog-section order-timeline-section">
      <h2>
        {t("orderTimeline.orderTimeline", { defaultValue: "Order timeline" })}
      </h2>
      <ErrorNotice error={activity.error} />
      {!!activity.error && (
        <Action onClick={activity.reload}>
          {t("orderTimeline.tryLoadingActivityAgain", {
            defaultValue: "Try loading activity again",
          })}
        </Action>
      )}
      {activity.loading && !newest.length && (
        <p role="status">
          {t("orderTimeline.loadingOrderActivity", {
            defaultValue: "Loading order activity…",
          })}
        </p>
      )}
      {!activity.loading && !activity.error && !newest.length && (
        <p>
          {t("orderTimeline.nothingHasHappenedOnThisOrderYet", {
            defaultValue: "Nothing has happened on this order yet.",
          })}
        </p>
      )}
      {!!shown.length && (
        <ol className="order-timeline">
          {shown.map((update, index) => {
            const who = whoLabel(viewer, update.byKind, update.byLabel, t);
            const when = (
              <>
                <bdi>{who}</bdi> ·{" "}
                <time dateTime={update.at}>
                  {shortDateTime(update.at, locale)}
                </time>{" "}
                · {relativeTime(update.at, undefined, locale)}
              </>
            );
            if (update.from && update.to)
              return (
                <li key={`${update.at}:${String(index)}`} data-status="true">
                  <p className="order-timeline-status">
                    {t("orderTimeline.statusChanged", {
                      defaultValue: "Status changed: {{from}} {{arrow}} {{to}}",
                      from: stateOption(update.from, t),
                      to: stateOption(update.to, t),
                      arrow: dir === "rtl" ? "←" : "→",
                    })}
                  </p>
                  {update.note && (
                    <p className="preserve-lines" dir="auto">
                      {update.note}
                    </p>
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
                      ? t("orderTimeline.activityNote", {
                          defaultValue: "{{action}}: {{note}}",
                          action: activitySentence(update.action, viewer, t),
                          note: update.note,
                        })
                      : activitySentence(update.action, viewer, t)}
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
          {t("orderTimeline.showEarlier", { defaultValue: "Show earlier" })}
        </Action>
      )}
    </section>
  );
}
