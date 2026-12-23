import { createContext, useEffect, useSyncExternalStore } from "react";

/** The page's own state when a repeated session check gets no answer (#907). */
export interface Connection {
  phase: "lost" | "failed" | "back";
  /** A try that the person pressed is under way. */
  trying: boolean;
  /** How many of those tries failed. */
  tries: number;
  /** When a signed-in staff page closes, or null. */
  closesAt: number | null;
  /** The sign-in page has nothing that could be out of date. */
  entry: boolean;
  retry: () => void;
  dismiss: () => void;
}

/** One session check serves the page and every dialog, wherever it mounts. */
let connection: Connection | null = null;
/** Parts on screen that show their own connection notice, such as the chat. */
let owners = 0;
const watchers = new Set<() => void>();
const tell = () => {
  for (const watcher of watchers) watcher();
};
const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
  };
};
export function setConnection(next: Connection | null) {
  if (next === connection) return;
  connection = next;
  tell();
}
export const useConnection = () =>
  useSyncExternalStore(
    watch,
    () => connection,
    () => null,
  );
/**
 * Whether the page's notice says that the connection is lost. A page's quiet
 * "Try again" then steps aside: pressed offline, it would hide the page.
 */
export function useConnectionLost() {
  const current = useConnection();
  return !!current && current.phase !== "back";
}
/** Whether a part of the page speaks for the connection instead of the page. */
export const useConnectionOwned = () =>
  useSyncExternalStore(
    watch,
    () => owners > 0,
    () => false,
  );
/** While active, only the caller's own connection notice shows on the page. */
export function useOwnConnectionNotice(active: boolean) {
  useEffect(() => {
    if (!active) return;
    owners++;
    tell();
    return () => {
      owners--;
      tell();
    };
  }, [active]);
  return useConnection();
}

/** The page's own check, for the button of such a section. */
export function retryConnection() {
  if (connection && connection.phase !== "back") connection.retry();
}
/** Whether the dialog around the reader is open; null outside a dialog. */
export const DialogOpen = createContext<boolean | null>(null);
/** "Connected again." ends with the dialog that showed it. */
export function endConnectedAgain() {
  if (connection?.phase === "back") connection.dismiss();
}

let pressed = false;
const waiting = new Set<() => void>();
if (typeof document !== "undefined") {
  const down = () => {
    pressed = true;
  };
  const up = () => {
    if (!pressed) return;
    pressed = false;
    // The click or submit that belongs to this press comes first.
    setTimeout(() => {
      if (pressed) return;
      for (const run of [...waiting]) run();
    });
  };
  for (const type of ["pointerdown", "keydown"])
    document.addEventListener(type, down, true);
  for (const type of ["pointerup", "pointercancel", "keyup", "contextmenu"])
    document.addEventListener(type, up, true);
  // A native menu or a system shortcut can swallow the release.
  document.addEventListener(
    "pointermove",
    (event) => {
      if (!event.buttons) up();
    },
    { capture: true, passive: true },
  );
  window.addEventListener("blur", up);
}
/**
 * Runs `change` once no pointer or key is down, so nothing moves under a press
 * beside money and a held Enter can't reach the next control. Returns a cancel.
 */
export function whenReleased(change: () => void) {
  if (!pressed) {
    change();
    return () => undefined;
  }
  const run = () => {
    waiting.delete(run);
    change();
  };
  waiting.add(run);
  return () => {
    waiting.delete(run);
  };
}
