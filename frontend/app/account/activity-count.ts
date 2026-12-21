import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { z } from "../validation";

const noticesSchema = z.object({
  notifications: z.array(z.object({ read: z.boolean() })),
  next: z.string(),
  // Card #659: the portal's unread total, older pages included.
  unread: z.number().int().nonnegative().optional(),
});
const refreshEvery = 2 * 60 * 1000;
/** Fired after a notice is marked read, so navigation drops it straight away. */
export const activityReadEvent = "playora:activity-read";

/**
 * Unread notices for the navigation pill: the API's total (card #659), or the
 * newest page's count from an API without one. Failures are silent: the pill
 * is a convenience and never blocks navigation.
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
          const shown = page.notifications.filter(
            (notice) => !notice.read,
          ).length;
          const unread = Math.min(page.unread ?? shown, 99);
          const more =
            page.unread === undefined
              ? !!page.next && shown === page.notifications.length
              : page.unread > 99;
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
