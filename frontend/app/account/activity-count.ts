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
export function useUnreadActivity(enabled: boolean) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const load = () => {
      void get("/me/notifications?after=", noticesSchema)
        .then((page) => {
          if (!active) return;
          const unread = page.notifications.filter(
            (notice) => !notice.read,
          ).length;
          const more = !!page.next && unread === page.notifications.length;
          setLabel(unread ? `${String(unread)}${more ? "+" : ""}` : "");
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(() => {
      if (!document.hidden) load();
    }, refreshEvery);
    window.addEventListener(activityReadEvent, load);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(activityReadEvent, load);
    };
  }, [enabled]);
  return label;
}
