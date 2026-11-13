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
    const item = element.querySelector<HTMLElement>('[aria-current="page"]');
    if (item && element.scrollWidth > element.clientWidth) {
      const left =
        item.offsetLeft - (element.clientWidth - item.offsetWidth) / 2;
      element.scrollTo({ left: Math.max(0, left) });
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
