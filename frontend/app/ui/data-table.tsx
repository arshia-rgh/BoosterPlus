import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { Link, useLocation } from "../portal-router";
import { Icon } from "./icon";
import { PanelState } from "./feedback";
import { TableRegion } from "./primitives";
import { formatDate, localZone } from "./format";
import "./data-table.css";

/**
 * DataTable (DESIGN §6.9, §8.2): sticky header, `aria-sort`, each row one
 * link plus an actions menu, a density toggle (52 / 40 px rows), column
 * visibility, selection only when there are bulk actions. Below 768 the rows
 * become stacked label/value cards. Numeric columns are right-aligned and
 * tabular. Empty, loading and error states use PanelState.
 */
export type Column<Row> = {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Numbers and money: right-aligned, tabular figures. */
  numeric?: boolean;
  /** Makes the column sortable; sorts the rows on this page. */
  sortValue?: (row: Row) => string | number;
  /** With `serverSort`: the API's sort key for this column (card #150). */
  sortKey?: string;
  /** The direction of a first press; a duration reads longest first. */
  sortFirst?: Sort["direction"];
  /** Starts hidden; the person can show it from Columns. */
  defaultHidden?: boolean;
};
export type RowLink = {
  to: string;
  label: ReactNode;
  state?: unknown;
  onClick?: () => void;
};
export type RowAction = {
  /** Stable semantic identity when actions can be reordered. */
  id?: string;
  label: string;
  /** A link action; `onSelect` then runs as it is followed. */
  to?: string;
  state?: unknown;
  onSelect?: () => void;
};
/**
 * A row as a compact card below 1280 (R-089, R-091, card #555): the row's link and an
 * optional badge (a status pill) on the first line, then a few short lines.
 */
export type RowCard = { badge?: ReactNode; lines: ReactNode[] };
export type BulkAction = {
  /** Stable semantic identity when actions can be reordered. */
  id?: string;
  label: string;
  run: (keys: string[]) => void | Promise<void>;
};
type Density = "comfortable" | "compact";
export type Sort = { key: string; direction: "ascending" | "descending" };

/**
 * A server-sorted table's sort, kept in the URL as `sort` and `dir`. A
 * change drops the page cursor, so the list starts again at page 1. `dir`
 * follows the value shown in the column. A key outside `keys` (a hand-edited
 * link) falls back instead of reaching the API.
 */
export function useUrlSort(
  params: URLSearchParams,
  setParams: (update: (previous: URLSearchParams) => URLSearchParams) => void,
  fallback: Sort,
  keys: string[],
): { sort: Sort; change: (next: Sort) => void; query: Record<string, string> } {
  const key = params.get("sort");
  const sort: Sort =
    key && keys.includes(key)
      ? {
          key,
          direction: params.get("dir") === "asc" ? "ascending" : "descending",
        }
      : fallback;
  return {
    sort,
    query: {
      sort: sort.key,
      dir: sort.direction === "ascending" ? "asc" : "desc",
    },
    change: (next) => {
      setParams((query) => {
        for (const name of ["after", "offset", "pages"]) query.delete(name);
        query.set("sort", next.key);
        query.set("dir", next.direction === "ascending" ? "asc" : "desc");
        return query;
      });
    },
  };
}

/**
 * Table id → the server sort pressed, until its rows arrive. `search` is the
 * URL it produced, so moving to another view drops the wait.
 */
const sortFocus = new Map<string, Sort & { search?: string }>();
/** A table that unmounts and does not come straight back drops its wait. */
const sortFocusDrop = new Map<string, number>();

const preferenceEvent = "playora:preference";
const memory = new Map<string, string>();
function subscribePreference(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(preferenceEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(preferenceEvent, callback);
  };
}
/**
 * A per-browser display preference (table density, columns, a collapsed
 * sidebar). The server and hydration render the default; storage that is
 * blocked keeps the choice for this page only.
 */
export function useStoredPreference(
  key: string,
): [string | null, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribePreference,
    () => {
      try {
        return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    () => null,
  );
  const set = useCallback(
    (next: string) => {
      memory.set(key, next);
      try {
        window.localStorage.setItem(key, next);
      } catch {
        // Kept in memory for this page.
      }
      window.dispatchEvent(new Event(preferenceEvent));
    },
    [key],
  );
  return [value, set];
}
function parseTable(raw: string | null): {
  density?: Density;
  columns?: Record<string, boolean>;
} {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return {};
    // An older `hidden` list (card #150) becomes per-column hides only: the
    // columns it left out were not chosen, so view defaults still apply.
    const record = value as {
      density?: unknown;
      columns?: unknown;
      hidden?: unknown;
    };
    const columns: unknown =
      record.columns ??
      (Array.isArray(record.hidden)
        ? Object.fromEntries(
            record.hidden
              .filter((key): key is string => typeof key === "string")
              .map((key) => [key, false]),
          )
        : undefined);
    return {
      ...(record.density === "comfortable" || record.density === "compact"
        ? { density: record.density }
        : {}),
      ...(columns &&
      typeof columns === "object" &&
      !Array.isArray(columns) &&
      Object.values(columns).every((shown) => typeof shown === "boolean")
        ? { columns: columns as Record<string, boolean> }
        : {}),
    };
  } catch {
    return {};
  }
}

/**
 * Escape, outside clicks and focus moving out close a small menu; Escape
 * returns focus to the trigger.
 */
export function useDismiss(
  open: boolean,
  close: () => void,
  root: RefObject<HTMLElement | null>,
  trigger: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const element = root.current;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    // Focus moving to something outside (Tab past the end). A blur with
    // no new target is a click on nothing, which pointerdown handles.
    const leave = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && !root.current?.contains(next)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!root.current?.contains(event.target as Node)) return;
      event.preventDefault();
      close();
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    element?.addEventListener("focusout", leave);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      element?.removeEventListener("focusout", leave);
    };
  }, [open, close, root, trigger]);
}

/** Client data in the viewer's own zone; never rendered on the server. */
export function localDateTime(value: string, locale: Locale = "en") {
  return formatDate(value, {
    style: "date-time",
    locale,
    timeZone: localZone(),
  });
}

function RowActions({ name, actions }: { name: string; actions: RowAction[] }) {
  const { t } = useI18n("ui");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  useDismiss(open, close, root, button);
  if (actions.length === 0) return null;
  return (
    <div className="data-table-actions" ref={root}>
      <button
        ref={button}
        type="button"
        className="data-table-icon-button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <Icon
          name="dots-three"
          label={t("ui:dataTable.actionsFor", {
            defaultValue: "Actions for {{name}}",
            name,
          })}
        />
      </button>
      <ul id={id} className="data-table-menu" hidden={!open}>
        {actions.map((action, index) => (
          <li key={action.id ?? action.to ?? index}>
            {action.to ? (
              <Link
                to={action.to}
                state={action.state}
                onClick={() => {
                  close();
                  action.onSelect?.();
                }}
              >
                {action.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  close();
                  action.onSelect?.();
                }}
              >
                {action.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DataTable<Row>({
  id,
  label,
  columns,
  rows,
  rowKey,
  rowLink,
  rowName,
  rowActions,
  rowData,
  bulkActions,
  loading = false,
  error,
  onRetry,
  empty,
  toolbar,
  card,
  serverSort,
}: {
  /** Stable name: stores this table's density and columns per browser. */
  id: string;
  /** Names the table (caption) and its scrolling region. */
  label: string;
  columns: Column<Row>[];
  rows: Row[] | null;
  rowKey: (row: Row) => string;
  /** The row's one link, rendered in the first column. */
  rowLink: (row: Row) => RowLink;
  /** Plain words naming the row, for the actions and selection controls. */
  rowName: (row: Row) => string;
  rowActions?: (row: Row) => RowAction[];
  /** `data-*` attributes for a row (scroll anchors, tests). */
  rowData?: (row: Row) => Record<`data-${string}`, string>;
  bulkActions?: BulkAction[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty: { title: string; description: string; action?: ReactNode };
  /** Controls before the table settings (saved views, refresh). */
  toolbar?: ReactNode;
  /**
   * The row as a compact card below 1280. Without it, rows there become
   * stacked label/value cards.
   */
  card?: ((row: Row) => RowCard) | undefined;
  /**
   * The API sorts the whole list (card #150): columns with a `sortKey`
   * re-query it, and the rows keep the order they arrive in.
   */
  serverSort?: { sort: Sort; change: (next: Sort) => void };
}) {
  const { t, locale } = useI18n("ui");
  const { search } = useLocation();
  const [stored, setStored] = useStoredPreference(`playora.table.${id}`);
  const preference = parseTable(stored);
  const density: Density = preference.density ?? "compact";
  // A person's own choice wins; otherwise the view's default.
  const hidden = columns
    .filter(
      (column) => !(preference.columns?.[column.key] ?? !column.defaultHidden),
    )
    .map((column) => column.key);
  const [localSort, setLocalSort] = useState<Sort | null>(null);
  const sort = serverSort ? serverSort.sort : localSort;
  const setSort = serverSort ? serverSort.change : setLocalSort;
  const sortable = (column: Column<Row>) =>
    serverSort ? !!column.sortKey : !!column.sortValue;
  const sortId = (column: Column<Row>) =>
    serverSort ? (column.sortKey ?? "") : column.key;
  // A server sort swaps the table (the page may remount) for its skeleton;
  // keep the keyboard on the header that was pressed once the new rows
  // arrive (WCAG 2.4.3).
  const tableRoot = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busyBulk, setBusyBulk] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const columnsRoot = useRef<HTMLDivElement>(null);
  const columnsButton = useRef<HTMLButtonElement>(null);
  const settingsId = useId();
  const closeColumns = useCallback(() => {
    setColumnsOpen(false);
  }, []);
  useDismiss(columnsOpen, closeColumns, columnsRoot, columnsButton);
  const keys = rows?.map(rowKey) ?? [];
  // Selection never outlives the rows it named (a new page or filter).
  const live = selected.filter((key) => keys.includes(key));
  const [first, ...rest] = columns;
  // The column a server-sorted table is sorted by always shows, whatever
  // was saved for another view, so the sort is never invisible (card #150).
  const pinned = (column: Column<Row>) =>
    !!serverSort && !!column.sortKey && column.sortKey === sort?.key;
  const visible = (column: Column<Row>) =>
    pinned(column) || !hidden.includes(column.key);
  const shown = [...(first ? [first] : []), ...rest.filter(visible)];
  const sorted = (() => {
    if (!rows || !sort || serverSort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sortValue) return rows;
    const value = column.sortValue;
    return [...rows].sort((a, b) => {
      const left = value(a),
        right = value(b);
      const order =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), locale);
      return sort.direction === "ascending" ? order : -order;
    });
  })();
  // Only what the person chose: a view's default hidden columns are not
  // saved, so they never carry into another view (card #150).
  const persist = (next: {
    density?: Density;
    columns?: Record<string, boolean>;
  }) => {
    setStored(JSON.stringify({ ...preference, ...next }));
  };
  const selectable = !!bulkActions?.length;
  const pageSort = !serverSort && shown.some((column) => !!column.sortValue);
  const allSelected = keys.length > 0 && live.length === keys.length;
  const state =
    rows === null
      ? loading
        ? "loading"
        : error
          ? "error"
          : "loading"
      : rows.length === 0
        ? error
          ? "error"
          : "empty"
        : "rows";
  useEffect(() => {
    window.clearTimeout(sortFocusDrop.get(id));
    return () => {
      sortFocusDrop.set(
        id,
        window.setTimeout(() => sortFocus.delete(id), 0),
      );
    };
  }, [id]);
  useEffect(() => {
    const pending = sortFocus.get(id);
    if (!pending) return;
    // Only the answer to the sort that was pressed (key and direction), not a
    // reply still on its way. The first render with it fixes the URL; a new
    // sort or another view (a new search) drops the wait.
    const matches =
      sort?.key === pending.key && sort.direction === pending.direction;
    if (pending.search === undefined) {
      if (!matches) return;
      pending.search = search;
    }
    if (!matches || pending.search !== search) {
      sortFocus.delete(id);
      return;
    }
    // An error or an empty list ends the wait without moving focus.
    if (state === "loading") return;
    const key = pending.key;
    sortFocus.delete(id);
    if (state !== "rows") return;
    // After the page's own effects, which may move focus to a results
    // heading; never away from a control the person has since moved to.
    queueMicrotask(() => {
      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        !tableRoot.current?.contains(active)
      )
        return;
      tableRoot.current
        ?.querySelector<HTMLButtonElement>(`button[data-sort="${key}"]`)
        ?.focus();
    });
  }, [state, sort?.key, sort?.direction, id, search]);
  return (
    <div
      ref={tableRoot}
      className="data-table"
      data-density={density}
      data-cards={card ? "" : undefined}
    >
      <div className="data-table-toolbar">
        {toolbar && <div className="data-table-toolbar-main">{toolbar}</div>}
        {/* Display settings only matter while there are rows to show. */}
        <div
          className="data-table-settings"
          role="group"
          aria-label={t("ui:dataTable.display", {
            defaultValue: "{{label}} display",
            label,
          })}
          hidden={state !== "rows"}
        >
          <div
            className="data-table-density"
            role="group"
            aria-label={t("dataTable.rows", { defaultValue: "Rows" })}
          >
            {(["comfortable", "compact"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={density === value}
                onClick={() => {
                  persist({ density: value });
                }}
              >
                {value === "comfortable"
                  ? t("ui:dataTable.comfortable", {
                      defaultValue: "Comfortable",
                    })
                  : t("ui:dataTable.compact", { defaultValue: "Compact" })}
              </button>
            ))}
          </div>
          {rest.length > 0 && (
            <div className="data-table-columns" ref={columnsRoot}>
              <button
                ref={columnsButton}
                type="button"
                className="data-table-text-button"
                aria-expanded={columnsOpen}
                aria-controls={settingsId}
                onClick={() => {
                  setColumnsOpen(!columnsOpen);
                }}
              >
                <Icon name="columns" />
                {t("dataTable.columns", { defaultValue: "Columns" })}
              </button>
              <fieldset id={settingsId} hidden={!columnsOpen}>
                <legend>
                  {t("dataTable.showColumns", { defaultValue: "Show columns" })}
                </legend>
                {rest.map((column) => (
                  <Fragment key={column.key}>
                    <label>
                      <input
                        type="checkbox"
                        checked={visible(column)}
                        disabled={pinned(column)}
                        aria-describedby={
                          pinned(column) ? `${settingsId}-pinned` : undefined
                        }
                        onChange={(event) => {
                          persist({
                            columns: {
                              ...preference.columns,
                              [column.key]: event.target.checked,
                            },
                          });
                        }}
                      />
                      {column.header}
                    </label>
                    {pinned(column) && (
                      // DESIGN: a disabled control shows its reason.
                      <span
                        id={`${settingsId}-pinned`}
                        className="data-table-columns-hint"
                      >
                        {t("dataTable.sortedColumnShown", {
                          defaultValue:
                            "Shown while the list is sorted by this column",
                        })}
                      </span>
                    )}
                  </Fragment>
                ))}
              </fieldset>
            </div>
          )}
          {/* Sorting reorders the loaded page only; the API pages by its own
              order (§6.5). */}
          {pageSort && (
            <p className="data-table-sort-note">
              {t("dataTable.sortingAppliesToThisPage", {
                defaultValue: "Sorting applies to this page",
              })}
            </p>
          )}
        </div>
      </div>
      {selectable && live.length > 0 && (
        <div
          className="data-table-bulk"
          role="region"
          aria-label={t("dataTable.selectedRows", {
            defaultValue: "Selected rows",
          })}
        >
          <p role="status">
            {t("ui:dataTable.selected", {
              defaultValue: "{{count}} rows selected",
              count: live.length,
              defaultValue_one: "{{count}} row selected",
            })}
          </p>
          {bulkActions.map((action, index) => (
            <button
              key={action.id ?? index}
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={busyBulk}
              onClick={() => {
                setBusyBulk(true);
                void Promise.resolve(action.run(live)).finally(() => {
                  setBusyBulk(false);
                  setSelected([]);
                });
              }}
            >
              {action.label}
            </button>
          ))}
          <button
            type="button"
            className="data-table-text-button"
            onClick={() => {
              setSelected([]);
            }}
          >
            {t("dataTable.clearSelection", { defaultValue: "Clear selection" })}
          </button>
        </div>
      )}
      {state === "loading" ? (
        // Skeleton rows shaped like the table (03 §6.2), no shimmer.
        <div className="data-table-skeleton" role="status">
          <span className="sr-only">
            {t("ui:dataTable.loading", {
              defaultValue: "Loading {{label}}",
              label: label.toLocaleLowerCase(locale),
            })}
          </span>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <span key={index} aria-hidden="true" />
          ))}
        </div>
      ) : state === "error" ? (
        <PanelState
          kind="error"
          title={t("ui:dataTable.couldNotLoad", {
            defaultValue: "{{label}} could not be loaded",
            label,
          })}
          description={
            error ??
            t("ui:dataTable.tryAgainSentence", { defaultValue: "Try again." })
          }
        >
          {onRetry && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              onClick={onRetry}
            >
              {t("dataTable.tryAgain", { defaultValue: "Try again" })}
            </button>
          )}
        </PanelState>
      ) : state === "empty" ? (
        <PanelState
          kind="empty"
          title={empty.title}
          description={empty.description}
        >
          {empty.action}
        </PanelState>
      ) : (
        <TableRegion label={label} className="data-table-region">
          <table aria-busy={loading || undefined}>
            <caption className="sr-only">{label}</caption>
            <thead>
              <tr>
                {selectable && (
                  <th scope="col" className="data-table-select">
                    <input
                      type="checkbox"
                      aria-label={t("dataTable.selectAllRowsOnThisPage", {
                        defaultValue: "Select all rows on this page",
                      })}
                      checked={allSelected}
                      ref={(input) => {
                        if (input)
                          input.indeterminate = live.length > 0 && !allSelected;
                      }}
                      onChange={() => {
                        setSelected(allSelected ? [] : keys);
                      }}
                    />
                  </th>
                )}
                {shown.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    data-numeric={column.numeric || undefined}
                    data-primary={column === first || undefined}
                    aria-sort={
                      sortable(column)
                        ? sort?.key === sortId(column)
                          ? sort.direction
                          : "none"
                        : undefined
                    }
                  >
                    {sortable(column) ? (
                      <button
                        type="button"
                        className="data-table-sort"
                        data-sort={sortId(column)}
                        onClick={() => {
                          const key = sortId(column);
                          const next: Sort =
                            sort?.key === key
                              ? {
                                  key,
                                  direction:
                                    sort.direction === "ascending"
                                      ? "descending"
                                      : "ascending",
                                }
                              : {
                                  key,
                                  direction: column.sortFirst ?? "ascending",
                                };
                          if (serverSort) sortFocus.set(id, next);
                          setSort(next);
                        }}
                      >
                        {column.header}
                        <Icon
                          name={
                            sort?.key !== sortId(column)
                              ? "caret-up-down"
                              : sort.direction === "ascending"
                                ? "caret-up"
                                : "caret-down"
                          }
                          size="sm"
                        />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                ))}
                {rowActions && (
                  <th
                    scope="col"
                    className="data-table-action-cell"
                    data-edit-entry
                  >
                    <span className="sr-only">
                      {t("dataTable.actions", { defaultValue: "Actions" })}
                    </span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {(sorted ?? []).map((row) => {
                const key = rowKey(row);
                const link = rowLink(row);
                const name = rowName(row);
                return (
                  <tr
                    key={key}
                    {...rowData?.(row)}
                    data-selected={
                      (selectable && live.includes(key)) || undefined
                    }
                  >
                    {selectable && (
                      <td className="data-table-select">
                        <input
                          type="checkbox"
                          aria-label={t("ui:dataTable.select", {
                            defaultValue: "Select {{name}}",
                            name,
                          })}
                          checked={live.includes(key)}
                          onChange={(event) => {
                            setSelected(
                              event.target.checked
                                ? [...live, key]
                                : live.filter((item) => item !== key),
                            );
                          }}
                        />
                      </td>
                    )}
                    {shown.map((column, index) => (
                      <td
                        key={column.key}
                        data-label={column.header}
                        data-numeric={column.numeric || undefined}
                        data-primary={index === 0 || undefined}
                      >
                        {index === 0 ? (
                          <Link
                            className="data-table-row-link"
                            to={link.to}
                            state={link.state}
                            onClick={link.onClick}
                          >
                            {link.label}
                          </Link>
                        ) : (
                          column.cell(row)
                        )}
                      </td>
                    ))}
                    {rowActions && (
                      // R-088 (round 10, H1): the row menu's shortcuts
                      // are not offered on an admin phone; the row's link
                      // stays (the hiding rule is the admin shell's).
                      <td className="data-table-action-cell" data-edit-entry>
                        <RowActions name={name} actions={rowActions(row)} />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableRegion>
      )}
      {state === "rows" && card && (
        <ul className="data-table-cards" aria-label={label}>
          {(sorted ?? []).map((row) => {
            const key = rowKey(row);
            const link = rowLink(row);
            const view = card(row);
            return (
              <li key={key} className="data-table-card" {...rowData?.(row)}>
                <p className="data-table-card-head">
                  <Link
                    className="data-table-card-link"
                    to={link.to}
                    state={link.state}
                    onClick={link.onClick}
                  >
                    {link.label}
                  </Link>
                  {view.badge}
                </p>
                {/* Round 9 (threejs F-2): one link per card. The row
                    menu's shortcuts stay on the table from 1280; on a
                    card, the record's own banner carries the next step. */}
                {view.lines
                  .filter((line) => line !== "" && line != null)
                  .map((line, index) => (
                    <p key={index} className="data-table-card-line">
                      {line}
                    </p>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

type Trail = { offset: number; cursor: string }[];
function readTrail(value: string | null): Trail {
  if (!value) return [];
  return value.split("~").flatMap((entry) => {
    const dot = entry.indexOf(".");
    const offset = Number(entry.slice(0, dot));
    return dot > 0 && Number.isInteger(offset) && offset >= 0
      ? [{ offset, cursor: entry.slice(dot + 1) }]
      : [];
  });
}
function writeTrail(trail: Trail) {
  return trail
    .map((entry) => `${String(entry.offset)}.${entry.cursor}`)
    .join("~");
}

/**
 * The cursor trail of a paged staff table (card #150): `after` is the
 * cursor, `offset` the rows before this page and `pages` the pages visited.
 * `previous` and `next` are the links to the neighbouring pages, or null.
 */
export function usePageLinks(count: number, next = "") {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const after = params.get("after") ?? "";
  const trail = after ? readTrail(params.get("pages")) : [];
  const from = after ? Math.max(0, Number(params.get("offset")) || 0) : 0;
  const page = trail.length + 1;
  const to = (cursor: string, offset: number, pages: Trail) => {
    const query = new URLSearchParams(params);
    query.delete("after");
    query.delete("offset");
    query.delete("pages");
    if (cursor) {
      query.set("after", cursor);
      query.set("offset", String(offset));
      if (pages.length) query.set("pages", writeTrail(pages));
    }
    return {
      pathname: location.pathname,
      search: query.size ? `?${query.toString()}` : "",
    };
  };
  const end = from + count;
  const last = trail.at(-1);
  return {
    trail,
    from,
    page,
    end,
    to,
    after,
    previous: last ? to(last.cursor, last.offset, trail.slice(0, -1)) : null,
    next: next
      ? to(next, end, [...trail, { offset: from, cursor: after }])
      : null,
  };
}

/**
 * Numbered Previous/Next pagination for admin tables (DESIGN §6.5) over the
 * API's cursors. The URL keeps the cursor (`after`), the rows before this
 * page (`offset`; card #150: `from` is a date filter on Orders and the audit log) and the pages visited (`pages`), so the count line is exact:
 * "Showing 51–100" while more exist, "Showing 51–73 of 73" at the end. A
 * filter change that drops `after` returns to page 1.
 */
export function TablePagination({
  count,
  next,
  noun: suppliedNoun,
  label: suppliedLabel,
}: {
  count: number;
  next: string;
  noun?: [string, string];
  label?: string;
}) {
  const { t, locale, formatNumber } = useI18n("ui");
  const noun = suppliedNoun ?? [
    t("ui:dataTable.row", { defaultValue: "row" }),
    t("ui:dataTable.rowsLower", { defaultValue: "rows" }),
  ];
  const label =
    suppliedLabel ?? t("ui:listRows.pages", { defaultValue: "Pages" });
  const { trail, from, page, end, to, after } = usePageLinks(count);
  const word = count === 1 && !next && from === 0 ? noun[0] : noun[1];
  const summary =
    locale !== "en"
      ? count === 0
        ? t("ui:dataTable.noResults", {
            defaultValue: "No results on this page",
          })
        : next
          ? t("ui:dataTable.resultRangeMore", {
              defaultValue: "Results {{start}}–{{end}}; more on the next page",
              start: formatNumber(from + 1),
              end: formatNumber(end),
            })
          : t("ui:dataTable.resultRange", {
              defaultValue: "Results {{start}}–{{end}} of {{total}}",
              start: formatNumber(from + 1),
              end: formatNumber(end),
              total: formatNumber(end),
            })
      : count === 0
        ? t("ui:dataTable.noRows", {
            defaultValue: "No {{noun}} on this page",
            noun: noun[1],
          })
        : next
          ? t("ui:dataTable.showingMore", {
              defaultValue:
                "Showing {{start}}–{{end}} {{noun}}; more on the next page",
              start: formatNumber(from + 1),
              end: formatNumber(end),
              noun: word,
            })
          : t("ui:dataTable.showingTotal", {
              defaultValue: "Showing {{start}}–{{end}} of {{total}} {{noun}}",
              start: formatNumber(from + 1),
              end: formatNumber(end),
              total: formatNumber(end),
              noun: word,
            });
  const previous = trail.at(-1);
  return (
    <nav className="data-table-pagination" aria-label={label}>
      <p role="status">{summary}</p>
      {(page > 1 || next) && (
        <ol>
          <li>
            {previous ? (
              <Link
                to={to(previous.cursor, previous.offset, trail.slice(0, -1))}
                rel="prev"
              >
                <Icon name="arrow-left" directional />
                {t("dataTable.previous", { defaultValue: "Previous" })}
              </Link>
            ) : (
              <span aria-disabled="true">
                <Icon name="arrow-left" directional />
                {t("dataTable.previous", { defaultValue: "Previous" })}
              </span>
            )}
          </li>
          {trail.map((entry, index) => (
            <li key={`${String(entry.offset)}.${entry.cursor}`}>
              <Link
                to={to(entry.cursor, entry.offset, trail.slice(0, index))}
                aria-label={t("ui:dataTable.page", {
                  defaultValue: "Page {{page}}",
                  page: formatNumber(index + 1),
                })}
              >
                {formatNumber(index + 1)}
              </Link>
            </li>
          ))}
          <li>
            <span
              aria-current="page"
              aria-label={t("ui:dataTable.page", {
                defaultValue: "Page {{page}}",
                page: formatNumber(page),
              })}
            >
              {formatNumber(page)}
            </span>
          </li>
          <li>
            {next ? (
              <Link
                to={to(next, end, [...trail, { offset: from, cursor: after }])}
                rel="next"
              >
                {t("dataTable.next", { defaultValue: "Next" })}
                <Icon name="arrow-right" directional />
              </Link>
            ) : (
              <span aria-disabled="true">
                {t("dataTable.next", { defaultValue: "Next" })}
                <Icon name="arrow-right" directional />
              </span>
            )}
          </li>
        </ol>
      )}
    </nav>
  );
}

/**
 * Saved views (04 §14.1 A): a segmented row of links, so each view is a URL
 * the queue can return to.
 */
export function SavedViews({
  label,
  views,
}: {
  label: string;
  views: { label: string; to: string; current: boolean }[];
}) {
  return (
    <nav className="data-table-views" aria-label={label}>
      {views.map((view) => (
        <Link
          key={view.to}
          to={view.to}
          aria-current={view.current ? "page" : undefined}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  );
}
