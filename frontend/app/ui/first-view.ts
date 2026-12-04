import { useEffect, useState, type RefObject } from "react";

/**
 * First view of an element (interface I-2, register R-041): "pending" until
 * what animates has been seen once after hydration, then "now" while its one
 * first-view animation plays, then "done". The state never goes back, so
 * scrolling away and back does not replay anything.
 *
 * What counts as seen: if the element contains first-view targets (the
 * ladder's `.rank-ladder-rail`, or anything marked `data-first-view`), one
 * of them entirely in the viewport; a thin track can be on screen while most
 * of a tall ladder is not (measured at 1024 × 768). Otherwise at least half
 * of the element, or half of the viewport for a tall one. Targets are the
 * fill's unclipped rail, never the fill itself: Chrome's
 * IntersectionObserver applies the target's own clip-path, and a pending
 * fill is clipped to nothing.
 *
 * Reduced motion needs no branch here: the motion tokens make the animation
 * 0.01 ms long, so it still ends (and fires `animationend`) at once.
 *
 * Kept in its own module, not app/ui/motion.ts, so a build that splits it
 * into a chunk never names that chunk `motion-*`, which the admin and
 * booster scene boundary check rejects (check-scene-budget.mjs --boundary).
 */
export type FirstView = "pending" | "now" | "done";

/** The keyframes whose end marks the first view as done. */
export const firstViewAnimations = new Set([
  "rank-ladder-first-fill",
  "order-moment-fill",
]);

/**
 * Past this, a first view counts as done even if no animation ran (for
 * example, the element has no fill). Above the longest motion token
 * (--dur-fill, 600 ms).
 */
export const firstViewFallbackMs = 1200;

/** The parts whose visibility decides a first view, when present. */
export const firstViewTarget = ".rank-ladder-rail, [data-first-view]";

/** A first-view target entirely in the viewport. */
export function wholeSeen(entry: IntersectionObserverEntry) {
  return entry.isIntersecting && entry.intersectionRatio >= 0.99;
}

/** At least half of the element, or half of the viewport for a tall one. */
export function halfSeen(entry: IntersectionObserverEntry) {
  if (!entry.isIntersecting) return false;
  const viewport = entry.rootBounds?.height ?? window.innerHeight;
  return (
    entry.intersectionRatio >= 0.5 ||
    entry.intersectionRect.height >= viewport / 2
  );
}

export function useFirstView(
  ref: RefObject<Element | null>,
  enabled = true,
): FirstView {
  const [view, setView] = useState<FirstView>("pending");
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element || view !== "pending") return;
    if (typeof IntersectionObserver !== "function") {
      // No way to tell visibility: show the final state, never animate.
      const timer = window.setTimeout(() => {
        setView("done");
      }, 0);
      return () => {
        window.clearTimeout(timer);
      };
    }
    const targets = [...element.querySelectorAll(firstViewTarget)];
    const seen = targets.length ? wholeSeen : halfSeen;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some(seen)) return;
        observer.disconnect();
        setView("now");
      },
      { threshold: [0, 0.5, 0.99, 1] },
    );
    for (const target of targets.length ? targets : [element])
      observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [ref, enabled, view]);
  useEffect(() => {
    const element = ref.current;
    if (view !== "now" || !element) return;
    const finish = (event: Event) => {
      const name = (event as Partial<AnimationEvent>).animationName;
      if (name !== undefined && !firstViewAnimations.has(name)) return;
      setView("done");
    };
    element.addEventListener("animationend", finish);
    element.addEventListener("animationcancel", finish);
    const timer = window.setTimeout(() => {
      setView("done");
    }, firstViewFallbackMs);
    return () => {
      element.removeEventListener("animationend", finish);
      element.removeEventListener("animationcancel", finish);
      window.clearTimeout(timer);
    };
  }, [ref, view]);
  return view;
}
