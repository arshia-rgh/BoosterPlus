import type { FocusEvent, KeyboardEvent, MouseEvent } from "react";

/** Icon-only header controls: Escape hides their tooltip (WCAG 1.4.13). */
export const tooltipDismissal = {
  onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape")
      event.currentTarget.setAttribute("data-tooltip-dismissed", "");
  },
  onBlur(event: FocusEvent<HTMLElement>) {
    event.currentTarget.removeAttribute("data-tooltip-dismissed");
  },
  onMouseEnter(event: MouseEvent<HTMLElement>) {
    const link = event.currentTarget;
    const escape = (key: globalThis.KeyboardEvent) => {
      if (key.key === "Escape") link.setAttribute("data-tooltip-dismissed", "");
    };
    document.addEventListener("keydown", escape);
    link.addEventListener(
      "mouseleave",
      () => {
        document.removeEventListener("keydown", escape);
        link.removeAttribute("data-tooltip-dismissed");
      },
      { once: true },
    );
  },
};
