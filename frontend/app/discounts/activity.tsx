import { createTranslator, type Translator } from "../i18n/runtime";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { percentLabel } from "../ui/price";
import { useI18n } from "../i18n/provider";
import { useState } from "react";
import { errorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import { Button } from "../ui/primitives";
import { Disclosure } from "../ui/primitives/disclosure";
import {
  categoryLabel,
  dateTime,
  gamesLabel,
  historySchema,
  type Definition,
  type Discount,
  type Revision,
} from "./admin-model";

const actions = new Map(
  Object.entries({
    created: "Created",
    updated: "Edited",
    activated: "Started",
    started: "Started now",
    paused: "Paused",
    resumed: "Resumed",
    ended: "Ended",
    archived: "Archived",
  }),
);
function scope(d: Definition, t: Translator, locale: Locale) {
  return d.scope === "items"
    ? t("activity.items", {
        count: d.items?.length ?? 0,
        countLabel: createFormatters(locale).formatNumber(d.items?.length ?? 0),
        defaultValue_one: "{{countLabel}} item",
        defaultValue_other: "{{countLabel}} items",
      })
    : d.scope === "category"
      ? categoryLabel(d.category, t)
      : t("activity.everything", { defaultValue: "Everything" });
}
function when(value: string | null | undefined, t: Translator, locale: Locale) {
  return value
    ? dateTime(value, locale)
    : t("activity.noEndDate", { defaultValue: "No end date" });
}
/** Field-level old → new changes between two stored definitions. */
export function changes(
  before: Definition,
  after: Definition,
  t: Translator = createTranslator("en", undefined, "discounts"),
  locale: Locale = "en",
): string[] {
  const out: string[] = [],
    { formatNumber } = createFormatters(locale);
  const add = (label: string, old: string, next: string) => {
    if (old !== next)
      out.push(
        t("activity.fieldChange", {
          defaultValue: "{{label}}: {{old}} → {{next}}",
          label,
          old,
          next,
        }),
      );
  };
  add(t("activity.name", { defaultValue: "Name" }), before.name, after.name);
  add(
    t("activity.discount", { defaultValue: "Discount" }),
    percentLabel(before.percent, locale),
    percentLabel(after.percent, locale),
  );
  add(
    t("activity.appliesTo", { defaultValue: "Applies to" }),
    scope(before, t, locale),
    scope(after, t, locale),
  );
  add(
    t("activity.game", { defaultValue: "Game" }),
    gamesLabel(before.games, t, locale),
    gamesLabel(after.games, t, locale),
  );
  add(
    t("activity.excludedItems", { defaultValue: "Excluded items" }),
    formatNumber(before.exclusions?.length ?? 0),
    formatNumber(after.exclusions?.length ?? 0),
  );
  if (
    JSON.stringify(before.items ?? []) !== JSON.stringify(after.items ?? []) &&
    (before.items?.length ?? 0) === (after.items?.length ?? 0)
  )
    out.push(
      t("activity.chosenItemsChanged", {
        defaultValue: "Chosen items changed",
      }),
    );
  add(
    t("activity.starts", { defaultValue: "Starts" }),
    when(before.starts_at, t, locale),
    when(after.starts_at, t, locale),
  );
  add(
    t("activity.ends", { defaultValue: "Ends" }),
    when(before.ends_at, t, locale),
    when(after.ends_at, t, locale),
  );
  add(
    t("activity.endShown", { defaultValue: "End date shown to customers" }),
    before.show_end_date
      ? t("activity.yes", { defaultValue: "Yes" })
      : t("activity.no", { defaultValue: "No" }),
    after.show_end_date
      ? t("activity.yes", { defaultValue: "Yes" })
      : t("activity.no", { defaultValue: "No" }),
  );
  return out;
}
type Entry = {
  key: string;
  label: string;
  actor: string;
  at: string;
  details: string[];
};
function entries(
  rule: Discount,
  revisions: Revision[],
  now = Date.now(),
  t: Translator = createTranslator("en", undefined, "discounts"),
  locale: Locale = "en",
) {
  const list: Entry[] = revisions.map((revision, index) => {
    const older = revisions[index + 1];
    return {
      key: String(revision.version),
      label:
        revision.version === 1 && revision.action === "activated"
          ? t("activity.createdStarted", {
              defaultValue: "Created and started",
            })
          : t(`activity.actions.${revision.action}`, {
              defaultValue:
                actions.get(revision.action) ??
                t("activity.changed", { defaultValue: "Changed" }),
            }),
      actor:
        revision.actor_name ||
        t("activity.staffMember", { defaultValue: "Staff member" }),
      at: revision.created_at,
      details: older
        ? changes(older.definition, revision.definition, t, locale)
        : [],
    };
  });
  // Automatic start and end follow the dates; they are attributed to the system.
  const d = rule.definition;
  const activation = revisions.find((revision) =>
    ["activated", "resumed", "started"].includes(revision.action),
  );
  if (
    rule.status === "active" &&
    activation &&
    new Date(d.starts_at).getTime() >
      new Date(activation.created_at).getTime() &&
    new Date(d.starts_at).getTime() <= now
  )
    list.push({
      key: "auto-start",
      label: t("activity.startedAutomatically", {
        defaultValue: "Started automatically",
      }),
      actor: t("activity.system", { defaultValue: "System" }),
      at: d.starts_at,
      details: [],
    });
  if (rule.status === "active" && rule.phase === "expired" && d.ends_at)
    list.push({
      key: "auto-end",
      label: t("activity.endedAutomatically", {
        defaultValue: "Ended automatically",
      }),
      actor: t("activity.system", { defaultValue: "System" }),
      at: d.ends_at,
      details: [],
    });
  return list.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
}

export function Activity({ rule }: { rule: Discount }) {
  const { t, locale } = useI18n("discounts");
  const [before, setBefore] = useState<number[]>([]);
  const cursor = before.at(-1);
  const resource = useResource(
    `/admin/discounts/${encodeURIComponent(rule.id)}/history${cursor ? `?before=${String(cursor)}` : ""}`,
    historySchema,
  );
  const [pages, setPages] = useState<ReadonlyMap<number, Revision[]>>(
    () => new Map(),
  );
  const page = cursor ?? 0;
  if (resource.data && pages.get(page) !== resource.data.revisions) {
    const loaded = resource.data.revisions;
    setPages((old) => new Map(old).set(page, loaded));
  }
  const revisions = [0, ...before].flatMap((key) => pages.get(key) ?? []);
  const oldest = revisions.at(-1);
  return (
    <Disclosure
      className="discount-panel discount-disclosure discount-activity"
      summary={t("activity.activity", { defaultValue: "Activity" })}
    >
      <div className="discount-disclosure-body discount-stack">
        {resource.error ? (
          <p role="alert" className="discount-inline-error">
            {errorMessage(resource.error, t, locale)}{" "}
            <Button variant="text" onClick={resource.reload}>
              {t("activity.tryAgain", { defaultValue: "Try again" })}
            </Button>
          </p>
        ) : null}
        {resource.loading && !revisions.length && (
          <p role="status" className="discount-hint">
            {t("activity.loadingActivity", {
              defaultValue: "Loading activity…",
            })}
          </p>
        )}
        {revisions.length > 0 && (
          <ol className="discount-timeline">
            {entries(rule, revisions, undefined, t, locale).map((entry) => (
              <li key={entry.key}>
                <p>
                  <strong>{entry.label}</strong> · {entry.actor} ·{" "}
                  <time dateTime={entry.at}>{dateTime(entry.at, locale)}</time>
                </p>
                {entry.details.length > 0 && (
                  <ul>
                    {entry.details.map((detail) => (
                      <li key={detail}>{detail}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
        {oldest &&
          oldest.version > 1 &&
          (pages.get(page)?.length ?? 0) >= 20 && (
            <Button
              variant="secondary"
              busy={resource.loading}
              busyLabel={t("activity.loading", { defaultValue: "Loading…" })}
              onClick={() => {
                setBefore((old) => [...old, oldest.version]);
              }}
            >
              {t("activity.olderActivity", { defaultValue: "Older activity" })}
            </Button>
          )}
      </div>
    </Disclosure>
  );
}
