import { useEffect, type RefObject } from "react";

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
    if (item && element.scrollWidth > element.clientWidth) {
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
    }
    const mark = () => {
      const start = element.scrollLeft > 1;
      const end =
        element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
      element.toggleAttribute("data-more-start", start);
      element.toggleAttribute("data-more-end", end);
    };
    mark();
    element.addEventListener("scroll", mark, { passive: true });
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(mark) : null;
    observer?.observe(element);
    return () => {
      element.removeEventListener("scroll", mark);
      observer?.disconnect();
    };
  }, [nav, current]);
}
