import { useEffect, useRef } from "react";
import { focusValidationTarget } from "./form-validation";

/**
 * When `state` changes, moves focus to `target` if the control that had it was
 * just disabled or removed, so it never drops to the page (#753). Focus the
 * person has already moved is left alone. No target: focus stays as it is.
 */
export function useRecoverFocus(
  state: unknown,
  target: () => HTMLElement | null | undefined,
) {
  const previous = useRef(state);
  // Read while rendering: the update that follows may take focus away.
  const before =
    typeof document === "undefined" ? null : document.activeElement;
  useEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    // Nothing had focus, or its control is still there and usable.
    if (
      !before ||
      before === document.body ||
      (before.isConnected && !before.matches(":disabled"))
    )
      return;
    const active = document.activeElement;
    if (active && active !== document.body && active !== before) return;
    const element = target();
    if (!element) return;
    // Text such as an error takes focus from script only.
    if (element.tabIndex < 0) element.tabIndex = -1;
    focusValidationTarget(element);
  });
}

/** The error shown closest to a control, in its own panel first. */
export function nearestAlert(control: HTMLElement | null) {
  for (let node = control?.parentElement; node; node = node.parentElement) {
    const alert = node.querySelector<HTMLElement>('[role="alert"]');
    if (alert) return alert;
  }
  return null;
}
