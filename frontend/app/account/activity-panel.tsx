import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  AvatarMenu,
  MessagesLink,
  NotificationBell,
  SheetAccount,
} from "./header-account";
import { WalletHeader } from "../wallet/balance";

// The root header slot remains mounted for the lifetime of the page.
const subscribeHeader = () => () => undefined;
const headerSlot = () => document.getElementById("customer-activity-slot");
const sheetSlot = () => document.getElementById("customer-menu-slot");
const serverSlot = () => null;

export type HeaderIdentity = {
  id: string;
  name: string;
  /** Other workspaces this identity may open (avatar menu). */
  extra?: readonly { href: string; label: string }[];
};

/**
 * Signed-in header actions (DESIGN §7.1, §7.2): wallet, bell, Messages and
 * the account menu; for customers also the menu sheet's account rows.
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
  const sheet = useSyncExternalStore(subscribeHeader, sheetSlot, serverSlot);
  const actions = (
    <div className="header-account">
      <NotificationBell booster={booster} viewer={identity.id} />
      {!booster && <MessagesLink />}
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
      {host ? createPortal(actions, host) : actions}
      {!booster &&
        sheet &&
        createPortal(<SheetAccount name={identity.name} />, sheet)}
    </>
  );
}
