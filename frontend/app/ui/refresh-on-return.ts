import { useEffect } from "react";
import { reachable } from "../identity/api";
import { reconnectedEvent } from "../identity/portal";

/** Reads again unless the server can't be reached: what is shown stays (#907). */
export function reloadIfReachable(reload: () => void) {
  void reachable().then((answered) => {
    if (answered) reload();
  });
}

/**
 * Re-reads a page's data when the visitor comes back to it (register
 * R-013): on window focus and when the tab becomes visible again, at most
 * once per `minGapMs`. Pages that use it carry no manual Refresh control.
 * Without a connection the page keeps what it shows, and reads it again once
 * the server answers (#907).
 */
export function useRefreshOnReturn(reload: () => void, minGapMs = 30_000) {
  useEffect(() => {
    let active = true;
    let last = Date.now();
    const run = () => {
      if (document.hidden) return;
      const now = Date.now();
      if (now - last < minGapMs) return;
      last = now;
      void reachable().then((answered) => {
        if (!active) return;
        if (answered) reload();
        else last = 0;
      });
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    window.addEventListener(reconnectedEvent, reload);
    return () => {
      active = false;
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener(reconnectedEvent, reload);
    };
  }, [reload, minGapMs]);
}
