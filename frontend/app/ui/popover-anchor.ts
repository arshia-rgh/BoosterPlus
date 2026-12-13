import { useEffect } from "react";

// The space between the trigger and the list (DESIGN §6.8 popovers).
const gap = 8;

/**
 * Puts an absolute popover (`--menu-top`, page coordinates) under the
 * control that opens it, or above it when the list would run off the bottom
 * of the window. In the top layer it is placed against the page, so it
 * scrolls with its control (the storefront header scrolls, DESIGN §7.2).
 * With `alignEnd` it also ends at its control's inline end (`--menu-end`),
 * kept inside the window: the storefront header is centred, so the window
 * edge is not the header's.
 */
export function useAnchoredPopover(id: string, alignEnd = false) {
  useEffect(() => {
    const menu = document.getElementById(id);
    const trigger = document.querySelector(`[popovertarget="${id}"]`);
    if (!menu || !trigger) return;
    let frame = 0;
    const place = () => {
      const box = trigger.getBoundingClientRect();
      const height = menu.getBoundingClientRect().height + gap;
      const top =
        box.bottom + height > innerHeight && box.top >= height
          ? box.top - height
          : box.bottom + gap;
      menu.style.setProperty(
        "--menu-top",
        `${String(Math.round(top + scrollY))}px`,
      );
      if (!alignEnd) return;
      const rtl = getComputedStyle(trigger).direction === "rtl";
      const width = document.documentElement.clientWidth;
      const end = rtl ? box.left : width - box.right;
      // The page's side gutter stays clear on both sides.
      const gutter =
        parseFloat(getComputedStyle(menu).getPropertyValue("--wrap-margin")) ||
        0;
      const room = width - menu.getBoundingClientRect().width - gutter;
      menu.style.setProperty(
        "--menu-end",
        `${String(Math.round(Math.max(gutter, Math.min(end, room)) + (rtl ? scrollX : -scrollX)))}px`,
      );
    };
    const open = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      // Still hidden, the list has no height: it starts under the control.
      // The frame callback runs once it is shown but before it first paints,
      // so a list that must open above never shows below for a frame.
      place();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    menu.addEventListener("beforetoggle", open);
    return () => {
      cancelAnimationFrame(frame);
      menu.removeEventListener("beforetoggle", open);
    };
  }, [id, alignEnd]);
}
