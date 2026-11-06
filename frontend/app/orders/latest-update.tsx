import { useEffect, useState } from "react";
import { stateOption } from "./model";
import {
  activitySentence,
  relativeTime,
  whoLabel,
  type OrderUpdate,
} from "./order-activity";
import { shortDateTime, type Role } from "./order-clarity";

/** Colour follows the text; the text alone always carries the meaning. */
export function StatusChange({ from, to }: { from: string; to: string }) {
  return (
    <p className="status-change">
      <span className="sr-only">
        Status changed from {stateOption(from)} to {stateOption(to)}.
      </span>
      <span className="status-change-chips" aria-hidden="true">
        <span className="status-chip" data-state={from}>
          {stateOption(from)}
        </span>
        <span className="status-change-arrow">→</span>
        <span className="status-chip" data-state={to}>
          {stateOption(to)}
        </span>
      </span>
    </p>
  );
}

const seenKey = (role: Role, orderID: string) =>
  `playora:order-seen:${role}:${orderID}`;
function readSeen(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeSeen(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The "New" tag is a convenience; private windows may refuse storage.
  }
}

export function LatestUpdate({
  update,
  viewer: role,
  orderID,
  progress,
  noteShown = false,
}: {
  update: OrderUpdate;
  viewer: Role;
  orderID: string;
  /** The current percentage. Progress has no From value to compare. */
  progress?: number | undefined;
  /** The banner's reason already says it, so don't print it twice. */
  noteShown?: boolean;
}) {
  const key = seenKey(role, orderID);
  // What had been seen when this page opened stays new until the next visit.
  const [seen] = useState(() => readSeen(key));
  useEffect(() => {
    writeSeen(key, update.at);
  }, [key, update.at]);
  const own =
    (role === "customer" && update.byKind === "customer") ||
    (role === "booster" && update.byKind === "booster");
  const fresh = !own && seen !== update.at;
  const who = whoLabel(role, update.byKind, update.byLabel);
  return (
    <section
      className="latest-update"
      aria-label="Latest update"
      aria-live="polite"
    >
      <p className="latest-update-eyebrow">
        Latest update
        {fresh && <span className="latest-update-new">New</span>}
      </p>
      {update.from && update.to ? (
        <StatusChange from={update.from} to={update.to} />
      ) : (
        <p className="latest-update-sentence">
          {activitySentence(update.action, role)}
          {update.action === "progress" && progress !== undefined
            ? `: ${String(progress)}%`
            : ""}
        </p>
      )}
      {update.note && !noteShown && (
        <p className="latest-update-note preserve-lines">{update.note}</p>
      )}
      <p className="latest-update-by">
        By {who} · <time dateTime={update.at}>{shortDateTime(update.at)}</time>{" "}
        · {relativeTime(update.at)}
      </p>
    </section>
  );
}
