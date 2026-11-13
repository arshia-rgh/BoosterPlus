import { useEffect, useState, type ReactNode } from "react";
import { useOnScreenKeyboard } from "../experience/on-screen-keyboard";
import "./mobile-action-bar.css";

const fieldSelector =
  "input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), a[href]";

/**
 * The mobile action bar (DESIGN §7.5; 04 §6.2, §7.2): below 1024 a fixed bar
 * with the price and the step's primary (`lg`). It reserves `--actionbar-h`,
 * sits above the safe area (and above the workspace bottom bar where there is
 * one), and steps aside while the on-screen keyboard is open or while any of
 * the `watch` elements (the in-page action it repeats) is on screen.
 *
 * The primary either goes to the in-page `target` (`#id` link) or runs the
 * same step as the in-page action (`onClick`).
 */
export function MobileActionBar({
  price,
  label,
  watch,
  target,
  onClick,
  className,
}: {
  /** Shown in `--money`. The page states the price for assistive technology. */
  price: ReactNode;
  label: string;
  /**
   * The in-page action(s) this bar repeats, as element ids or CSS selectors;
   * while one is on screen the bar steps aside.
   */
  watch: readonly string[];
  /** The element id the primary links to (when there is no `onClick`). */
  target?: string;
  onClick?: () => void;
  className?: string;
}) {
  const keyboard = useOnScreenKeyboard();
  const [covered, setCovered] = useState(false);
  const watched = watch.join("\n");
  useEffect(() => {
    if (typeof IntersectionObserver !== "function") return;
    const seen = new Map<Element, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
      setCovered([...seen.values()].some(Boolean));
    });
    for (const entry of new Set(watched.split("\n").filter(Boolean))) {
      const node =
        document.getElementById(entry) ?? document.querySelector(entry);
      if (node) observer.observe(node);
    }
    return () => {
      observer.disconnect();
    };
  }, [watched]);
  return (
    <div
      className={"mobile-action-bar" + (className ? " " + className : "")}
      data-keyboard-open={keyboard || undefined}
      data-covered={covered || undefined}
    >
      <div className="mobile-action-bar-price" aria-hidden="true">
        {price}
      </div>
      {onClick ? (
        <button
          type="button"
          className="btn"
          data-variant="primary"
          data-size="lg"
          onClick={onClick}
        >
          {label}
        </button>
      ) : (
        <a
          className="btn"
          data-variant="primary"
          data-size="lg"
          href={"#" + (target ?? watch[0] ?? "main")}
          onClick={(event) => {
            // Focus follows the jump: the first field there, else the target
            // itself (a heading with tabindex="-1"), never <body>.
            const node = target ? document.getElementById(target) : null;
            if (!node) return;
            event.preventDefault();
            const field = node.querySelector<HTMLElement>(fieldSelector);
            if (field) field.focus();
            else {
              if (!node.hasAttribute("tabindex"))
                node.setAttribute("tabindex", "-1");
              node.focus();
            }
          }}
        >
          {label}
        </a>
      )}
    </div>
  );
}
