import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { z } from "../validation";

const noticesSchema = z.object({
  notifications: z.array(z.object({ read: z.boolean() })),
  next: z.string(),
});
const refreshEvery = 2 * 60 * 1000;
/** Fired after a notice is marked read, so navigation drops it straight away. */
export const activityReadEvent = "playora:activity-read";

/**
 * Unread notices for the navigation pill, counted from the newest page. Failures
 * are silent: the pill is a convenience and never blocks navigation.
 */
export function useUnreadActivity(viewer: string | false) {
  const [state, setState] = useState({ viewer, label: "" });
  if (state.viewer !== viewer) setState({ viewer, label: "" });
  useEffect(() => {
    if (!viewer) return;
    let latest = 0;
    const load = () => {
      const request = ++latest;
      void get("/me/notifications?after=", noticesSchema)
        .then((page) => {
          if (request !== latest) return;
          const unread = page.notifications.filter(
            (notice) => !notice.read,
          ).length;
          const more = !!page.next && unread === page.notifications.length;
          setState({
            viewer,
            label: unread ? `${String(unread)}${more ? "+" : ""}` : "",
          });
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(() => {
      if (!document.hidden) load();
    }, refreshEvery);
    window.addEventListener(activityReadEvent, load);
    return () => {
      latest++;
      window.clearInterval(timer);
      window.removeEventListener(activityReadEvent, load);
    };
  }, [viewer]);
  return state.viewer === viewer ? state.label : "";
}

/**
 * Workspace navigation badges (03 §2.5): orders waiting for the customer and
 * unread messages. The header's activity reader already polls `/me/overview`;
 * it publishes the counts here so the rail, tabs and bottom bar read the same
 * figures without a second request. Labels are display strings ("3", "5+").
 */
export type WorkspaceCounts = { orders: string; messages: string };
const noCounts: WorkspaceCounts = { orders: "", messages: "" };
let counts = noCounts;
const listeners = new Set<() => void>();
export function publishWorkspaceCounts(next: WorkspaceCounts | null) {
  const value = next ?? noCounts;
  if (value.orders === counts.orders && value.messages === counts.messages)
    return;
  counts = value;
  for (const listener of listeners) listener();
}
export function subscribeWorkspaceCounts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const workspaceCounts = () => counts;
export const serverWorkspaceCounts = () => noCounts;
