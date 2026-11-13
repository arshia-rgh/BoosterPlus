import { useEffect, useState } from "react";

/** Fields that bring up an on-screen keyboard when focused on a phone. */
const typing =
  "textarea, input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file], [type=hidden])";

/** Smaller differences are browser toolbars sliding in and out, not a keyboard. */
const keyboardMinimum = 150;

/**
 * Whether an on-screen keyboard covers part of the screen: a typing field has
 * focus and the visual viewport is clearly shorter than the window. Pinch zoom
 * also shrinks the visual viewport, so its scale is taken out first.
 */
export function onScreenKeyboardOpen(): boolean {
  if (typeof window === "undefined") return false;
  const viewport = window.visualViewport;
  if (!viewport) return false;
  const active = document.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    !(active.isContentEditable || active.matches(typing))
  )
    return false;
  return (
    window.innerHeight - viewport.height * viewport.scale > keyboardMinimum
  );
}

/**
 * Tracks the on-screen keyboard so a fixed mobile action bar can step aside
 * while the customer types (DESIGN §7.5).
 */
export function useOnScreenKeyboard(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      setOpen(onScreenKeyboardOpen());
    };
    update();
    viewport.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      viewport.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);
  return open;
}
