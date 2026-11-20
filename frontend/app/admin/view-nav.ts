import { useEffect, type RefObject } from "react";
import { inlineDirection } from "../ui/direction";

/**
 * A view row that scrolls sideways (DESIGN §7.3, like the game bar): the
 * current item scrolls into view, and `data-more-start` / `data-more-end`
 * mark the edges with more items so CSS can fade them as a hint.
 */
export function useViewNav(
  nav: RefObject<HTMLElement | null>,
  current: string,
) {
  useEffect(() => {
    const element = nav.current;
    if (!element) return;
    const item = element.querySelector<HTMLElement>('[aria-current="page"]');
    const center = () => {
      if (!item || element.scrollWidth <= element.clientWidth) return;
      // Physical deltas work in both LTR and RTL's negative scrollLeft range.
      const frame = element.getBoundingClientRect();
      const target = item.getBoundingClientRect();
      const left =
        element.scrollLeft +
        target.left -
        frame.left -
        (frame.width - target.width) / 2;
      element.scrollTo({ left });
    };
    center();
    const mark = () => {
      const maximum = Math.max(0, element.scrollWidth - element.clientWidth);
      // Clamp Safari's rubber-band overscroll before marking logical edges.
      const position = Math.max(
        0,
        Math.min(maximum, inlineDirection(element) * element.scrollLeft),
      );
      const start = position > 1;
      const end = position < maximum - 1;
      element.toggleAttribute("data-more-start", start);
      element.toggleAttribute("data-more-end", end);
    };
    mark();
    element.addEventListener("scroll", mark, { passive: true });
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(mark) : null;
    observer?.observe(element);
    const directionObserver = new MutationObserver(() => {
      center();
      mark();
    });
    directionObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dir"],
    });
    return () => {
      element.removeEventListener("scroll", mark);
      observer?.disconnect();
      directionObserver.disconnect();
    };
  }, [nav, current]);
}
