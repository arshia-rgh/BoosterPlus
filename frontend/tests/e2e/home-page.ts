import type { Page } from "@playwright/test";

/**
 * Card #559: the text and rank emblems inside each `selector` box that are
 * cut: wider than their own box, or reaching past the box or past any
 * ancestor on the way up to it that clips (overflow other than visible).
 * The homepage ladder tiles, summary, service cards and offer plates must
 * keep every word and emblem whole. Visually hidden text is skipped; a
 * multi-line clamp ("…") is not a cut. Returns "class: text" for each (an
 * emblem names its tile's text), so a failure names it.
 */
export function clipped(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((boxes) =>
    boxes.flatMap((box) =>
      [box, ...box.querySelectorAll<HTMLElement>("*")]
        .filter(
          (element) =>
            !element.closest(".visually-hidden") &&
            (element.matches(".rank-goal-emblem") ||
              [...element.childNodes].some(
                (node) =>
                  node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
              )),
        )
        .filter((element) => {
          const own = element.getBoundingClientRect();
          if (!own.width || !own.height) return false;
          // An emblem draws its sprite past its own box on purpose.
          if (
            !element.matches(".rank-goal-emblem") &&
            element.scrollWidth > element.clientWidth + 1
          )
            return true;
          const outside = (frame: DOMRect) =>
            own.left < frame.left - 1 ||
            own.right > frame.right + 1 ||
            own.top < frame.top - 1 ||
            own.bottom > frame.bottom + 1;
          for (
            let parent = element.parentElement;
            parent && parent !== box && box.contains(parent);
            parent = parent.parentElement
          ) {
            const style = getComputedStyle(parent);
            if (
              (style.overflowX !== "visible" ||
                style.overflowY !== "visible") &&
              outside(parent.getBoundingClientRect())
            )
              return true;
          }
          return outside(box.getBoundingClientRect());
        })
        .map(
          (element) =>
            `${element.getAttribute("class") ?? element.tagName}: ${(element.textContent.trim() || element.parentElement?.textContent) ?? ""}`,
        ),
    ),
  );
}
