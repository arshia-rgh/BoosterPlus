import { useEffect, useRef } from "react";
import { useLocation } from "../portal-router";

/** How long a client navigation may wait for its page heading to render. */
const settleMs = 3000;

/**
 * Moves focus to the page h1 after every client-side navigation (DESIGN §7.4,
 * §9 2.4.3). The first document load keeps the browser's normal focus, and
 * search-parameter or hash changes that keep the path keep the page. Pages
 * that move focus themselves win: a record section switch focuses its
 * content, a dialog keeps its own focus, so either leaves the h1 alone.
 */
export function RouteFocus() {
  const { pathname } = useLocation();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const first = previous.current === null;
    const changed = previous.current !== pathname;
    previous.current = pathname;
    if (first || !changed) return;
    const deliberate = () => {
      const active = document.activeElement;
      if (document.querySelector("dialog[open]")) return true;
      // Page code focused something it made focusable for that purpose.
      return (
        active instanceof HTMLElement &&
        active !== document.body &&
        active.closest("main") !== null &&
        active.getAttribute("tabindex") === "-1"
      );
    };
    const focus = () => {
      if (deliberate()) return true;
      const heading = document.querySelector<HTMLElement>("main h1");
      if (!heading) return false;
      if (!heading.hasAttribute("tabindex"))
        heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
      // A kept scroll position (preventScrollReset) can leave the heading
      // above the screen: bring it into view without a jump.
      const box = heading.getBoundingClientRect();
      if (
        (box.top < 0 || box.bottom > window.innerHeight) &&
        typeof heading.scrollIntoView === "function"
      )
        heading.scrollIntoView({ block: "nearest" });
      return true;
    };
    if (focus()) return;
    // A route can commit before its heading renders (deferred data).
    const observer = new MutationObserver(() => {
      if (focus()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = window.setTimeout(() => {
      observer.disconnect();
    }, settleMs);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [pathname]);
  return null;
}
