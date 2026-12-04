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
    // Round 12 (L9): the row scrolls only when the current item is off
    // screen, and then centres it. It used to centre every time from
    // offsetLeft, which is measured from the page, not the row, so
    // /admin/finance opened scrolled with its first tab cut. Both boxes are
    // now measured on screen, from the row itself.
    const item = element.querySelector<HTMLElement>('[aria-current="page"]');
    const center = () => {
      if (!item || element.scrollWidth <= element.clientWidth) return;
      // Physical deltas work in both LTR and RTL's negative scrollLeft range.
      const frame = element.getBoundingClientRect();
      const box = item.getBoundingClientRect();
      if (box.left < frame.left || box.right > frame.right)
        element.scrollTo({
          left:
            element.scrollLeft +
            box.left -
            frame.left -
            (frame.width - box.width) / 2,
        });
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
