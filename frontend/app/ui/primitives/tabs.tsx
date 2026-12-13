import "./tabs.css";
import { inlineDirection } from "../direction";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type TabItem = { id: string; label: string; content: ReactNode };

/** Room the row keeps at its end for the fade (tabs.css). */
const fade = 40;

/**
 * Scrolls a tab row (never the page) so `tab` is fully visible, clear of
 * the end fade. Works in both directions: it moves by the overlap measured
 * on screen, which scrollLeft follows in LTR and RTL alike.
 */
export function revealInRow(row: HTMLElement, tab: HTMLElement) {
  const box = row.getBoundingClientRect();
  const item = tab.getBoundingClientRect();
  const rtl = inlineDirection(row) === -1;
  const start = rtl ? box.right - item.right : item.left - box.left;
  const end = rtl
    ? item.left - (box.left + fade)
    : box.right - fade - item.right;
  if (start < 0) row.scrollLeft += rtl ? -start : start;
  else if (end < 0) row.scrollLeft += rtl ? end : -end;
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
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tab = refs.current.get(selected);
    if (row.current && tab) revealInRow(row.current, tab);
  }, [selected]);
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
      <div ref={row} className="tabs-list" role="tablist" aria-label={label}>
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
