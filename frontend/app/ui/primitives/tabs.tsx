import "./tabs.css";
import { inlineDirection } from "../direction";
import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type TabItem = { id: string; label: string; content: ReactNode };

/** The widest edge fade (tabs.css); a tab stops this far from either edge. */
const fade = 40;
const selectedTab =
  '[aria-current="page"], [aria-current="true"], [aria-selected="true"]';

/** Room from the row's inline edges to the tab's; negative where it is cut. */
function room(row: HTMLElement, tab: Element) {
  const box = row.getBoundingClientRect();
  const item = tab.getBoundingClientRect();
  const left = item.left - box.left;
  const right = box.right - item.right;
  return inlineDirection(row) === 1
    ? { start: left, end: right }
    : { start: right, end: left };
}

/**
 * Scrolls a tab row (never the page) so `tab` is clear of both edge fades.
 * The browser stops at the row's own ends, where there is no fade.
 */
export function revealInRow(row: HTMLElement, tab: Element) {
  const { start, end } = room(row, tab);
  // A tab wider than the clear space shows its start.
  const by =
    start < fade
      ? start - fade
      : end < fade
        ? Math.min(fade - end, start - fade)
        : 0;
  // scrollLeft runs negative in right-to-left rows.
  if (by) row.scrollLeft += inlineDirection(row) * by;
}

/**
 * The `ref` of every scrolling tab row (DESIGN §6.5): keeps the selected tab,
 * and a tab reached by keyboard, clear of the fades, and tells tabs.css how
 * much each edge hides.
 */
export function tabRow(row: HTMLElement | null) {
  if (!row) return;
  // Where showing the selected tab left the row, and whether someone has
  // since scrolled that tab out of view.
  let placed = 0;
  let moved = false;
  const mark = () => {
    const first = row.firstElementChild;
    const last = row.lastElementChild;
    // An edge tab's own padding hides no words, so it needs no fade.
    const start = first
      ? -room(row, first).start -
        (parseFloat(getComputedStyle(first).paddingInlineStart) || 0)
      : 0;
    const end = last
      ? -room(row, last).end -
        (parseFloat(getComputedStyle(last).paddingInlineEnd) || 0)
      : 0;
    row.style.setProperty("--hidden-start", `${String(Math.max(0, start))}px`);
    row.style.setProperty("--hidden-end", `${String(Math.max(0, end))}px`);
  };
  const show = () => {
    const tab = row.querySelector(selectedTab);
    if (tab) revealInRow(row, tab);
    placed = row.scrollLeft;
    moved = false;
    mark();
  };
  const scroll = () => {
    const tab = row.querySelector(selectedTab);
    const { start, end } = tab ? room(row, tab) : { start: 0, end: 0 };
    // A tab wider than the row counts by its start; 1 px is rounding.
    moved =
      Math.abs(row.scrollLeft - placed) > 1 &&
      (start < -1 || (end < -1 && start > fade + 1));
    mark();
  };
  // A new size or list never takes the row from where someone moved it.
  const keep = () => {
    const focused = row.querySelector(":focus-visible");
    if (focused) revealInRow(row, focused);
    else if (!moved) {
      show();
      return;
    }
    mark();
  };
  const focus = (event: FocusEvent) => {
    const tab = event.target;
    // Only from the keyboard: a tab that moves under a press loses the click.
    if (tab instanceof Element && tab !== row && tab.matches(":focus-visible"))
      revealInRow(row, tab);
  };
  // Tab sizes change with the font, the language and their count badges.
  const sizes =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(keep);
  const watch = () => {
    sizes?.observe(row);
    for (const tab of row.children) sizes?.observe(tab);
  };
  const changes = new MutationObserver((records) => {
    if (records.some((record) => record.type === "attributes")) show();
    if (records.some((record) => record.type === "childList")) {
      watch();
      keep();
    }
  });
  changes.observe(row, {
    attributes: true,
    attributeFilter: ["aria-current", "aria-selected"],
    childList: true,
    subtree: true,
  });
  changes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["dir"],
  });
  watch();
  show();
  row.addEventListener("scroll", scroll, { passive: true });
  row.addEventListener("focusin", focus);
  return () => {
    sizes?.disconnect();
    changes.disconnect();
    row.removeEventListener("scroll", scroll);
    row.removeEventListener("focusin", focus);
  };
}

/**
 * In-page tabs (DESIGN §6.5): arrow keys with automatic activation, Home and
 * End, one tab stop. Record sections are links with URLs, not these.
 */
export function Tabs({
  label,
  items,
  defaultTab,
}: {
  label: string;
  items: readonly TabItem[];
  defaultTab?: string;
}) {
  const base = useId();
  const [selected, setSelected] = useState(defaultTab ?? items[0]?.id ?? "");
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = items.length - 1;
    const forward =
      inlineDirection(event.currentTarget) === 1 ? "ArrowRight" : "ArrowLeft";
    const next =
      event.key === forward
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft" || event.key === "ArrowRight"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    const item = items.at(next);
    if (!item) return;
    setSelected(item.id);
    refs.current.get(item.id)?.focus();
  };
  return (
    <div className="tabs">
      <div ref={tabRow} className="tabs-list" role="tablist" aria-label={label}>
        {items.map((item, index) => (
          <button
            key={item.id}
            ref={(node) => {
              if (node) refs.current.set(item.id, node);
              else refs.current.delete(item.id);
            }}
            type="button"
            role="tab"
            className="tab"
            id={`${base}-${item.id}-tab`}
            aria-controls={`${base}-${item.id}-panel`}
            aria-selected={item.id === selected}
            tabIndex={item.id === selected ? 0 : -1}
            onClick={() => {
              setSelected(item.id);
            }}
            onKeyDown={(event) => {
              move(event, index);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          className="tab-panel"
          id={`${base}-${item.id}-panel`}
          aria-labelledby={`${base}-${item.id}-tab`}
          hidden={item.id !== selected}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
