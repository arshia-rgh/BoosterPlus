import { useI18n } from "../i18n/provider";
import { useEffect, useState } from "react";
import { stateOption } from "./model";
import {
  activitySentence,
  relativeTime,
  whoLabel,
  type OrderUpdate,
} from "./order-activity";
import { shortDateTime, type Role } from "./order-clarity";
import { Trans } from "react-i18next";

/** Colour follows the text; the text alone always carries the meaning. */
export function StatusChange({ from, to }: { from: string; to: string }) {
  const { t, dir } = useI18n("orders");
  return (
    <p className="status-change">
      <span className="sr-only">
        {t("latestUpdate.statusChanged", {
          defaultValue: "Status changed from {{from}} to {{to}}.",
          from: stateOption(from, t),
          to: stateOption(to, t),
        })}
      </span>
      <span className="status-change-chips" aria-hidden="true">
        <span className="status-chip" data-state={from}>
          {stateOption(from, t)}
        </span>
        <span className="status-change-arrow">{dir === "rtl" ? "←" : "→"}</span>
        <span className="status-chip" data-state={to}>
          {stateOption(to, t)}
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
  const { t, i18n, locale, formatNumber } = useI18n("orders");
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
  const who = whoLabel(role, update.byKind, update.byLabel, t);
  return (
    <section
      className="latest-update"
      aria-label={t("latestUpdate.latestUpdate", {
        defaultValue: "Latest update",
      })}
      aria-live="polite"
    >
      <p className="latest-update-eyebrow">
        {t("latestUpdate.latestUpdate", { defaultValue: "Latest update" })}
        {fresh && (
          <span className="latest-update-new">
            {t("latestUpdate.new", { defaultValue: "New" })}
          </span>
        )}
      </p>
      {update.from && update.to ? (
        <StatusChange from={update.from} to={update.to} />
      ) : (
        <p className="latest-update-sentence">
          {update.action === "progress" && progress !== undefined
            ? t("latestUpdate.progress", {
                defaultValue: "{{action}}: {{percent}}",
                action: activitySentence(update.action, role, t),
                percent: formatNumber(progress / 100, {
                  style: "percent",
                  maximumFractionDigits: 2,
                }),
              })
            : activitySentence(update.action, role, t)}
        </p>
      )}
      {update.note && !noteShown && (
        <p className="latest-update-note preserve-lines" dir="auto">
          {update.note}
        </p>
      )}
      <p className="latest-update-by">
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="latestUpdate.by"
          defaults="By <actor>{{actor}}</actor> · <time/> · {{relative}}"
          values={{
            actor: who,
            relative: relativeTime(update.at, undefined, locale),
          }}
          components={{
            actor: <bdi />,
            time: (
              <time dateTime={update.at}>
                {shortDateTime(update.at, locale)}
              </time>
            ),
          }}
        />
      </p>
    </section>
  );
}
