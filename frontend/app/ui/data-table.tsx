import {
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
  label: string;
  /** A link action; `onSelect` then runs as it is followed. */
  to?: string;
  state?: unknown;
  onSelect?: () => void;
};
/**
 * A row as a compact card below 1024 (R-089, R-091): the row's link and an
 * optional badge (a status pill) on the first line, then a few short lines.
 */
export type RowCard = { badge?: ReactNode; lines: ReactNode[] };
export type BulkAction = {
  label: string;
  run: (keys: string[]) => void | Promise<void>;
};
type Density = "comfortable" | "compact";
type Sort = { key: string; direction: "ascending" | "descending" };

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
  hidden?: string[];
} {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return {};
    const record = value as { density?: unknown; hidden?: unknown };
    const hidden: unknown = record.hidden;
    return {
      ...(record.density === "comfortable" || record.density === "compact"
        ? { density: record.density }
        : {}),
      ...(Array.isArray(hidden) &&
      hidden.every((key): key is string => typeof key === "string")
        ? { hidden }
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
export function localDateTime(value: string) {
  return formatDate(value, {
    style: "date-time",
    timeZone: localZone(),
  });
}

function RowActions({ name, actions }: { name: string; actions: RowAction[] }) {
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
        <Icon name="dots-three" label={`Actions for ${name}`} />
      </button>
      <ul id={id} className="data-table-menu" hidden={!open}>
        {actions.map((action) => (
          <li key={action.label}>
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
   * The row as a compact card below 1024. Without it, rows there become
   * stacked label/value cards.
   */
  card?: ((row: Row) => RowCard) | undefined;
}) {
  const [stored, setStored] = useStoredPreference(`playora.table.${id}`);
  const preference = parseTable(stored);
  const density: Density = preference.density ?? "compact";
  const hidden =
    preference.hidden ??
    columns.filter((column) => column.defaultHidden).map((c) => c.key);
  const [sort, setSort] = useState<Sort | null>(null);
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
  const shown = [
    ...(first ? [first] : []),
    ...rest.filter((column) => !hidden.includes(column.key)),
  ];
  const sorted = (() => {
    if (!rows || !sort) return rows;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.sortValue) return rows;
    const value = column.sortValue;
    return [...rows].sort((a, b) => {
      const left = value(a),
        right = value(b);
      const order =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), "en-US");
      return sort.direction === "ascending" ? order : -order;
    });
  })();
  const persist = (next: { density?: Density; hidden?: string[] }) => {
    setStored(JSON.stringify({ density, hidden, ...next }));
  };
  const selectable = !!bulkActions?.length;
  const sortable = shown.some((column) => !!column.sortValue);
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
  return (
    <div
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
          aria-label={`${label} display`}
          hidden={state !== "rows"}
        >
          <div className="data-table-density" role="group" aria-label="Rows">
            {(["comfortable", "compact"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={density === value}
                onClick={() => {
                  persist({ density: value });
                }}
              >
                {value === "comfortable" ? "Comfortable" : "Compact"}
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
                Columns
              </button>
              <fieldset id={settingsId} hidden={!columnsOpen}>
                <legend>Show columns</legend>
                {rest.map((column) => (
                  <label key={column.key}>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(column.key)}
                      onChange={(event) => {
                        const next = event.target.checked
                          ? hidden.filter((key) => key !== column.key)
                          : [...hidden, column.key];
                        persist({ hidden: next });
                      }}
                    />
                    {column.header}
                  </label>
                ))}
              </fieldset>
            </div>
          )}
          {/* Sorting reorders the loaded page only; the API pages by its own
              order (§6.5). */}
          {sortable && (
            <p className="data-table-sort-note">Sorting applies to this page</p>
          )}
        </div>
      </div>
      {selectable && live.length > 0 && (
        <div
          className="data-table-bulk"
          role="region"
          aria-label="Selected rows"
        >
          <p role="status">
            {live.length} {live.length === 1 ? "row" : "rows"} selected
          </p>
          {bulkActions.map((action) => (
            <button
              key={action.label}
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
            Clear selection
          </button>
        </div>
      )}
      {state === "loading" ? (
        // Skeleton rows shaped like the table (03 §6.2), no shimmer.
        <div className="data-table-skeleton" role="status">
          <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <span key={index} aria-hidden="true" />
          ))}
        </div>
      ) : state === "error" ? (
        <PanelState
          kind="error"
          title={`${label} could not be loaded`}
          description={error ?? "Try again."}
        >
          {onRetry && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              onClick={onRetry}
            >
              Try again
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
                      aria-label="Select all rows on this page"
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
                      column.sortValue
                        ? sort?.key === column.key
                          ? sort.direction
                          : "none"
                        : undefined
                    }
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        className="data-table-sort"
                        onClick={() => {
                          setSort(
                            sort?.key === column.key &&
                              sort.direction === "ascending"
                              ? { key: column.key, direction: "descending" }
                              : { key: column.key, direction: "ascending" },
                          );
                        }}
                      >
                        {column.header}
                        <Icon
                          name={
                            sort?.key !== column.key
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
                    <span className="sr-only">Actions</span>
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
                          aria-label={`Select ${name}`}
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
                    menu's shortcuts stay on the table from 1024; on a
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
 * Numbered Previous/Next pagination for admin tables (DESIGN §6.5) over the
 * API's cursors. The URL keeps the cursor (`after`), the rows before this
 * page (`from`) and the pages visited (`pages`), so the count line is exact:
 * "Showing 51–100" while more exist, "Showing 51–73 of 73" at the end. A
 * filter change that drops `after` returns to page 1.
 */
export function TablePagination({
  count,
  next,
  noun = ["row", "rows"],
  label = "Pages",
}: {
  count: number;
  next: string;
  noun?: [string, string];
  label?: string;
}) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const after = params.get("after") ?? "";
  const trail = after ? readTrail(params.get("pages")) : [];
  const from = after ? Math.max(0, Number(params.get("from")) || 0) : 0;
  const page = trail.length + 1;
  const to = (cursor: string, offset: number, pages: Trail) => {
    const query = new URLSearchParams(params);
    query.delete("after");
    query.delete("from");
    query.delete("pages");
    if (cursor) {
      query.set("after", cursor);
      query.set("from", String(offset));
      if (pages.length) query.set("pages", writeTrail(pages));
    }
    return {
      pathname: location.pathname,
      search: query.size ? `?${query.toString()}` : "",
    };
  };
  const end = from + count;
  const word = count === 1 && !next && from === 0 ? noun[0] : noun[1];
  const summary =
    count === 0
      ? `No ${noun[1]} on this page`
      : next
        ? `Showing ${String(from + 1)}–${String(end)} ${word}; more on the next page`
        : `Showing ${String(from + 1)}–${String(end)} of ${String(end)} ${word}`;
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
                <Icon name="arrow-left" />
                Previous
              </Link>
            ) : (
              <span aria-disabled="true">
                <Icon name="arrow-left" />
                Previous
              </span>
            )}
          </li>
          {trail.map((entry, index) => (
            <li key={`${String(entry.offset)}.${entry.cursor}`}>
              <Link
                to={to(entry.cursor, entry.offset, trail.slice(0, index))}
                aria-label={`Page ${String(index + 1)}`}
              >
                {index + 1}
              </Link>
            </li>
          ))}
          <li>
            <span aria-current="page" aria-label={`Page ${String(page)}`}>
              {page}
            </span>
          </li>
          <li>
            {next ? (
              <Link
                to={to(next, end, [...trail, { offset: from, cursor: after }])}
                rel="next"
              >
                Next
                <Icon name="arrow-right" />
              </Link>
            ) : (
              <span aria-disabled="true">
                Next
                <Icon name="arrow-right" />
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
