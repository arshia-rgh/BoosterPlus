import { useEffect, useId, useRef, type MouseEvent } from "react";
import { Link } from "../portal-router";
import { Icon } from "./icon";
import "./nav-link.css";
import "./section-picker.css";

export type SectionItem = { to: string; label: string; current: boolean };

function close(event: MouseEvent<HTMLElement>) {
  try {
    event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
  } catch {
    // Already hidden.
  }
}

/**
 * The section picker (DESIGN §6.5 `.ws-pick`, `.fin-pick`): below 1024 a
 * side list or tab row becomes one labelled field that names the current
 * section. It is a menu button over real links, so moving through it never
 * navigates by itself (WCAG 3.2.2), unlike a select that navigates on change.
 */
export function SectionPicker({
  label,
  items,
  className = "",
}: {
  label: string;
  items: readonly SectionItem[];
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const list = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const current = items.find((item) => item.current);
  useEffect(() => {
    const menu = list.current;
    const trigger = button.current;
    if (!menu || !trigger) return;
    const toggled = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      // The list opens under the field, as wide as it (CSSOM, not inline
      // style: allowed by the style-src policy). Page coordinates, so the
      // list (absolute in the top layer) moves with the page on scroll.
      const box = trigger.getBoundingClientRect();
      menu.style.setProperty(
        "--pick-top",
        `${String(Math.round(box.bottom + scrollY + 4))}px`,
      );
      menu.style.setProperty(
        "--pick-left",
        `${String(Math.round(box.left + scrollX))}px`,
      );
      menu.style.setProperty(
        "--pick-width",
        `${String(Math.round(box.width))}px`,
      );
      (
        menu.querySelector<HTMLElement>('[aria-current="page"]') ??
        menu.querySelector<HTMLElement>("a")
      )?.focus();
    };
    menu.addEventListener("toggle", toggled);
    return () => {
      menu.removeEventListener("toggle", toggled);
    };
  }, []);
  return (
    // The whole picker is the navigation landmark, so its label and field
    // are inside one too (axe region, card #586).
    <nav
      className={`section-picker ${className}`.trim()}
      aria-labelledby={`${id}-label`}
    >
      <span id={`${id}-label`} className="section-picker-label">
        {label}
      </span>
      <button
        ref={button}
        type="button"
        className="section-picker-field"
        popoverTarget={`${id}-list`}
        aria-labelledby={`${id}-label ${id}-value`}
      >
        <span id={`${id}-value`}>{current?.label ?? label}</span>
        <Icon name="caret-down" size="sm" />
      </button>
      <div
        ref={list}
        id={`${id}-list`}
        className="section-picker-list"
        popover="auto"
      >
        <ul>
          {items.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className="navl"
                aria-current={item.current ? "page" : undefined}
                onClick={close}
              >
                {item.label}
                {item.current && <Icon name="check" size="sm" />}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
