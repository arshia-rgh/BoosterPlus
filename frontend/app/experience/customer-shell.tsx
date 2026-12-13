import CustomerActivity, { WorkspaceHeaderActions } from "../account/activity";
import "../ui/workspace.css";
import "../account/account.css";
import { useI18n } from "../i18n/provider";
import { LanguageSelector } from "../i18n/selector";
import { useLocation } from "../portal-router";
import type { FrameProps } from "../identity/frame";
import { StaffFrame } from "../ui/staff-frame";
import {
  boosterPrimary,
  boosterSecondary,
  currentItem,
  localizedItems,
  type WorkspaceItem,
} from "../account/nav-items";

/** The Pro (booster) workspace in the staff shell (DESIGN §7.1, §7.3). */
function ProShell({
  name,
  signedIn,
  session,
  children,
}: {
  name: string;
  signedIn: boolean;
  session: FrameProps["session"];
  children: FrameProps["children"];
}) {
  const { t } = useI18n("account");
  const { pathname } = useLocation();
  const primary = localizedItems(boosterPrimary, t);
  const secondary = localizedItems(boosterSecondary, t);
  const current = currentItem([...primary, ...secondary], pathname);
  const links = (items: WorkspaceItem[]) =>
    items.map((item) => ({ ...item, current: item === current }));
  return (
    <StaffFrame
      home="/booster"
      pill={t("ui:staffShell.pro", { defaultValue: "Pro" })}
      navLabel={t("account:navigation.proNavigation", {
        defaultValue: "Pro navigation",
      })}
      groups={[
        { links: links(primary) },
        {
          label: t("account:navigation.accountGroup", {
            defaultValue: "Account",
          }),
          links: links(secondary),
        },
      ]}
      tools={<div id="customer-activity-slot" />}
      person={name}
      foot={<LanguageSelector showLabel />}
    >
      {children}
      {signedIn && session && (
        <WorkspaceHeaderActions session={session} booster workspace />
      )}
    </StaffFrame>
  );
}

/**
 * Workspace shell (DESIGN §7.1). Customers: the storefront header above a
 * `.wrap` with the 240 px side list (or the "Account section" picker below
 * 1024) beside the page. Boosters: the Pro staff shell.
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
  if (booster && (signedIn || pending))
    return (
      <ProShell
        name={session?.user?.display_name ?? ""}
        signedIn={signedIn}
        session={session}
      >
        {children}
      </ProShell>
    );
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
      {signedIn || pending ? (
        <div className="wrap ws-layout">
          {navigation}
          {children}
        </div>
      ) : (
        <>
          {children}
          {navigation}
        </>
      )}
      {signedIn && !booster && <CustomerActivity session={session} workspace />}
    </div>
  );
}
