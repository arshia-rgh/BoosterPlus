import CustomerActivity, { WorkspaceHeaderActions } from "../account/activity";
import "../ui/workspace.css";
import "../account/account.css";
import { useLocation } from "../portal-router";
import type { FrameProps } from "../identity/frame";

/**
 * Workspace shell (DESIGN §7.1, 04 §1.2): navigation (rail, top tabs or
 * bottom bar) beside the page, in the Ledger register. The header actions
 * (wallet chip, bell, avatar menu) are portalled into the site header.
 */
export default function CustomerShell({
  session,
  children,
  navigation,
}: FrameProps) {
  const booster = useLocation().pathname.startsWith("/booster");
  const signedIn =
    !!session?.user &&
    !session.mfa_required &&
    session.capabilities.includes(booster ? "booster" : "account");
  // R-007: while the session request is pending on a workspace page, the
  // frame (navigation, h1, header placeholder) is already the signed-in one,
  // and the header keeps its placeholder until the account chips load.
  const pending = !session && !!navigation;
  return (
    <div
      data-workspace={booster ? "booster" : "customer"}
      data-register="ledger"
      data-session={pending ? "pending" : signedIn ? "signed-in" : undefined}
      className={
        signedIn || pending
          ? "customer-shell account-layout"
          : "customer-entry account-entry"
      }
    >
      {/* The page comes first in the DOM so keyboard order matches what is
          seen on phones (header, page, then the fixed bottom bar). From 768
          the layout grid places the navigation above or beside the page. */}
      {children}
      {navigation}
      {signedIn && !booster && <CustomerActivity session={session} workspace />}
      {signedIn && booster && (
        <WorkspaceHeaderActions session={session} booster workspace />
      )}
    </div>
  );
}
