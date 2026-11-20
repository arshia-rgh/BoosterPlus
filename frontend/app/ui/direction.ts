/** Reading direction at the interaction, including nested dir overrides. */
export function inlineDirection(element: Element): 1 | -1 {
  const direction = window.getComputedStyle(element).direction;
  // The attribute fallback also covers DOM-only tests without layout/CSS.
  const value = direction || element.closest("[dir]")?.getAttribute("dir");
  return value === "rtl" ? -1 : 1;
}
