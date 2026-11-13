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
function scope(d: Definition) {
  return d.scope === "items"
    ? `${String(d.items?.length ?? 0)} items`
    : d.scope === "category"
      ? categoryLabel(d.category)
      : "Everything";
}
function when(value: string | null | undefined) {
  return value ? dateTime(value) : "No end date";
}
/** Field-level old → new changes between two stored definitions. */
export function changes(before: Definition, after: Definition): string[] {
  const out: string[] = [];
  const add = (label: string, old: string, next: string) => {
    if (old !== next) out.push(`${label}: ${old} → ${next}`);
  };
  add("Name", before.name, after.name);
  add("Discount", `${String(before.percent)}%`, `${String(after.percent)}%`);
  add("Applies to", scope(before), scope(after));
  add("Game", gamesLabel(before.games), gamesLabel(after.games));
  add(
    "Excluded items",
    String(before.exclusions?.length ?? 0),
    String(after.exclusions?.length ?? 0),
  );
  if (
    JSON.stringify(before.items ?? []) !== JSON.stringify(after.items ?? []) &&
    (before.items?.length ?? 0) === (after.items?.length ?? 0)
  )
    out.push("Chosen items changed");
  add("Starts", when(before.starts_at), when(after.starts_at));
  add("Ends", when(before.ends_at), when(after.ends_at));
  add(
    "End date shown to customers",
    before.show_end_date ? "Yes" : "No",
    after.show_end_date ? "Yes" : "No",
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
function entries(rule: Discount, revisions: Revision[], now = Date.now()) {
  const list: Entry[] = revisions.map((revision, index) => {
    const older = revisions[index + 1];
    return {
      key: String(revision.version),
      label:
        revision.version === 1 && revision.action === "activated"
          ? "Created and started"
          : (actions.get(revision.action) ?? "Changed"),
      actor: revision.actor_name || "Staff member",
      at: revision.created_at,
      details: older ? changes(older.definition, revision.definition) : [],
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
      label: "Started automatically",
      actor: "System",
      at: d.starts_at,
      details: [],
    });
  if (rule.status === "active" && rule.phase === "expired" && d.ends_at)
    list.push({
      key: "auto-end",
      label: "Ended automatically",
      actor: "System",
      at: d.ends_at,
      details: [],
    });
  return list.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
}

export function Activity({ rule }: { rule: Discount }) {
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
      summary="Activity"
    >
      <div className="discount-disclosure-body discount-stack">
        {resource.error ? (
          <p role="alert" className="discount-inline-error">
            {errorMessage(resource.error)}{" "}
            <Button variant="text" onClick={resource.reload}>
              Try again
            </Button>
          </p>
        ) : null}
        {resource.loading && !revisions.length && (
          <p role="status" className="discount-hint">
            Loading activity…
          </p>
        )}
        {revisions.length > 0 && (
          <ol className="discount-timeline">
            {entries(rule, revisions).map((entry) => (
              <li key={entry.key}>
                <p>
                  <strong>{entry.label}</strong> · {entry.actor} ·{" "}
                  <time dateTime={entry.at}>{dateTime(entry.at)}</time>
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
              busyLabel="Loading…"
              onClick={() => {
                setBefore((old) => [...old, oldest.version]);
              }}
            >
              Older activity
            </Button>
          )}
      </div>
    </Disclosure>
  );
}
