import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { APIError } from "../identity/api";
import { useResource } from "../orders/resource";
import { overviewSchema } from "./overview-model";
import { publishWorkspaceCounts } from "./activity-count";
import { AvatarMenu, NotificationBell } from "./header-account";
import { WalletHeader } from "../wallet/balance";

// The root header slot remains mounted for the lifetime of the page.
const subscribeHeader = () => () => undefined;
const headerSlot = () => document.getElementById("customer-activity-slot");
const serverSlot = () => null;

export type HeaderIdentity = {
  id: string;
  name: string;
  /** Other workspaces this identity may open (avatar menu). */
  extra?: readonly { href: string; label: string }[];
};

/**
 * Signed-in header actions (DESIGN §7.1, §7.2): wallet chip, notifications
 * bell and avatar menu. For customers it also publishes the workspace
 * navigation counts from one `/me/overview` reader.
 */
export default function ActivityWork({
  identity,
  booster = false,
  workspace = false,
}: {
  identity: HeaderIdentity;
  booster?: boolean;
  workspace?: boolean;
}) {
  const host = useSyncExternalStore(subscribeHeader, headerSlot, serverSlot);
  const actions = (
    <div className="header-account">
      <NotificationBell booster={booster} viewer={identity.id} />
      <AvatarMenu
        booster={booster}
        name={identity.name}
        workspace={workspace}
        extra={identity.extra ?? []}
      />
    </div>
  );
  return (
    <>
      <WalletHeader booster={booster} />
      {!booster && <WorkspaceCounts />}
      {host ? createPortal(actions, host) : actions}
    </>
  );
}

/** Orders waiting for the customer and unread messages, for the nav badges. */
function WorkspaceCounts() {
  const work = useResource("/me/overview", overviewSchema);
  const { reload } = work;
  useEffect(() => {
    const sync = () => {
      if (!document.hidden && navigator.onLine) reload();
    };
    const timer = window.setInterval(sync, 30000);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [reload]);
  const data = work.data;
  const denied =
    work.error instanceof APIError &&
    [401, 403, 404].includes(work.error.status);
  useEffect(() => {
    if (!data || denied) {
      publishWorkspaceCounts(null);
      return;
    }
    const unread = data.messages.reduce((sum, item) => sum + item.unread, 0);
    publishWorkspaceCounts({
      orders: data.attention.length
        ? `${String(data.attention.length)}${data.more_attention ? "+" : ""}`
        : "",
      messages: unread
        ? `${String(unread)}${data.more_messages ? "+" : ""}`
        : "",
    });
  }, [data, denied]);
  useEffect(
    () => () => {
      publishWorkspaceCounts(null);
    },
    [],
  );
  return null;
}
