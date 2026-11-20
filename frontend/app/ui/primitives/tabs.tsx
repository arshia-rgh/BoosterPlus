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
      <div className="tabs-list" role="tablist" aria-label={label}>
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
