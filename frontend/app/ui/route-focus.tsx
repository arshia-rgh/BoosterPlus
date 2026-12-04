import { useEffect, useRef } from "react";
import { useLocation } from "../portal-router";

/** How long a client navigation may wait for its page heading to render. */
const settleMs = 3000;
/** How long a #fragment arrival may wait for its target to render. */
const arriveMs = 2000;

function deliberate() {
  const active = document.activeElement;
  if (document.querySelector("dialog[open]")) return true;
  // Page code focused something it made focusable for that purpose.
  return (
    active instanceof HTMLElement &&
    active !== document.body &&
    active.closest("main") !== null &&
    active.getAttribute("tabindex") === "-1"
  );
}

export function focusHeading() {
  const heading = document.querySelector<HTMLElement>("main h1");
  if (!heading) return;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

/**
 * Lands on a #fragment target that may render after the route (its data
 * loads on the client, so the browser's own fragment scroll found nothing):
 * waits up to arriveMs for it, scrolls it to the top (its scroll-margin
 * applies) and focuses it, or the page h1 when it can't take focus. A page
 * that handles its own target first (#purchase-review focuses its heading
 * before its id appears) wins. A client navigation whose target never
 * appears falls back to the h1; a first load keeps the browser's focus.
 */
function arrive(id: string, fallback: boolean) {
  let frame = 0;
  const find = () => {
    try {
      return document.getElementById(decodeURIComponent(id));
    } catch {
      return null; // a malformed escape names nothing
    }
  };
  const land = () => {
    const target = find();
    if (!target) return false;
    if (deliberate()) return true;
    // Two frames: whatever revealed the target paints first, so the scroll
    // is never part of that frame's layout shift (§11.3, round 38).
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (deliberate() || !target.isConnected) return;
        target.scrollIntoView({ block: "start" });
        if (target.hasAttribute("tabindex") || target.tabIndex >= 0)
          target.focus({ preventScroll: true });
        else focusHeading();
      });
    });
    return true;
  };
  if (land())
    return () => {
      cancelAnimationFrame(frame);
    };
  const observer = new MutationObserver(() => {
    if (land()) observer.disconnect();
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["id"],
  });
  const timer = window.setTimeout(() => {
    observer.disconnect();
    if (fallback && !deliberate()) focusHeading();
  }, arriveMs);
  return () => {
    observer.disconnect();
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
  };
}

/**
 * Moves focus to the page h1 after every client-side navigation (DESIGN §7.4,
 * §9 2.4.3). The first document load keeps the browser's normal focus, and
 * search-parameter or hash changes that keep the path keep the page. Pages
 * that move focus themselves win: a record section switch focuses its
 * content, a dialog keeps its own focus, so either leaves the h1 alone.
 * A destination with a #fragment belongs to its target, as in a browser,
 * including the first load: see arrive() (round 39).
 */
export function RouteFocus() {
  const { pathname, hash } = useLocation();
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const first = previous.current === null;
    const changed = previous.current !== pathname;
    previous.current = pathname;
    if (hash && (first || changed)) return arrive(hash.slice(1), !first);
    if (first || !changed) return;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the hash is read for the path change only; a hash-only change keeps the page.
  }, [pathname]);
  return null;
}
