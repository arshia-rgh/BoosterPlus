import { createTranslator, type Translator } from "../i18n/runtime";
import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { percentLabel } from "../ui/price";
import { useI18n } from "../i18n/provider";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { actionVerifiedEvent, errorMessage } from "../identity/api";
import { activePortal } from "../identity/portal";
import { useResource } from "../orders/resource";
import { Button } from "../ui/primitives";
import { CardHead } from "../admin/staff-page";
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
  // Staff-typed names keep their own direction inside the sentence.
  add(
    t("activity.name", { defaultValue: "Name" }),
    `\u2068${before.name}\u2069`,
    `\u2068${after.name}\u2069`,
  );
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
  // The resource rereads only its current (oldest) page after an
  // authenticator check: start again from the newest, which may hold new
  // revisions. Older pages go, as new entries shift the page edges (#665).
  useEffect(() => {
    const portal = activePortal();
    const verified = (event: Event) => {
      const detail: unknown =
        event instanceof CustomEvent ? event.detail : null;
      if (
        typeof detail === "object" &&
        detail !== null &&
        "portal" in detail &&
        detail.portal === portal
      ) {
        setBefore([]);
        setPages((old) => new Map(old.has(0) ? [[0, old.get(0) ?? []]] : []));
      }
    };
    window.addEventListener(actionVerifiedEvent, verified);
    return () => {
      window.removeEventListener(actionVerifiedEvent, verified);
    };
  }, []);
  const revisions = [0, ...before].flatMap((key) => pages.get(key) ?? []);
  const oldest = revisions.at(-1);
  // Judge "more" on the last page loaded, so the button stays (busy) while the
  // next page loads and disappears only after a short last page.
  const lastLoaded = [0, ...before].filter((key) => pages.has(key)).at(-1);
  const more =
    !!oldest &&
    oldest.version > 1 &&
    (pages.get(lastLoaded ?? 0)?.length ?? 0) >= 20;
  // When the last page removes the pressed button, keep focus in the list.
  const list = useRef<HTMLOListElement>(null);
  const card = useRef<HTMLElement>(null);
  const pressed = useRef(false);
  // Try again lives in the alert, which unmounts on success: go to the list.
  const retried = useRef(false);
  const loaded = pages.has(page);
  // Layout effect: focus moves in the commit that removes the button, so it
  // never rests on the body in between.
  useLayoutEffect(() => {
    if (!pressed.current) return;
    // A failed page leaves its alert and the button in place: wait for the retry.
    if (resource.error || !loaded) return;
    pressed.current = false;
    // Only when focus went with the removed control (or stayed in this card):
    // staff who moved on while the page loaded keep their place.
    const focus = document.activeElement;
    const lost =
      !focus || focus === document.body || !!card.current?.contains(focus);
    if (lost && (!more || retried.current)) list.current?.focus();
    retried.current = false;
  }, [loaded, more, resource.error]);
  return (
    <section
      ref={card}
      className="ui-card discount-activity"
      aria-labelledby="discount-activity"
    >
      <CardHead
        id="discount-activity"
        title={t("activity.activity", { defaultValue: "Activity" })}
      />
      {resource.error ? (
        <p role="alert" className="discount-inline-error">
          {errorMessage(resource.error, t, locale)}{" "}
          <Button
            variant="text"
            onClick={() => {
              pressed.current = true;
              retried.current = true;
              resource.reload();
            }}
          >
            {t("activity.tryAgain", { defaultValue: "Try again" })}
          </Button>
        </p>
      ) : null}
      {resource.loading && !revisions.length && (
        <p role="status" className="staff-panel-line">
          {t("activity.loadingActivity", {
            defaultValue: "Loading activity…",
          })}
        </p>
      )}
      {revisions.length > 0 && (
        <ol className="discount-timeline" ref={list} tabIndex={-1}>
          {entries(rule, revisions, undefined, t, locale).map((entry) => (
            <li key={entry.key}>
              <p className="discount-timeline-head">
                <span>{entry.label}</span>
                <span className="staff-small staff-subtle">
                  {entry.actor} ·{" "}
                  <time dateTime={entry.at}>{dateTime(entry.at, locale)}</time>
                </span>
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
      {oldest && more && (
        <Button
          variant="secondary"
          busy={resource.loading}
          busyLabel={t("activity.loading", { defaultValue: "Loading…" })}
          onClick={() => {
            pressed.current = true;
            // This press, not an earlier failed Try again, decides the focus.
            retried.current = false;
            // After a failed page the cursor is already there: fetch it again.
            if (cursor === oldest.version) resource.reload();
            else setBefore((old) => [...old, oldest.version]);
          }}
        >
          {t("activity.olderActivity", { defaultValue: "Older activity" })}
        </Button>
      )}
    </section>
  );
}
