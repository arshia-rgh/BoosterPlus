import { useI18n } from "../i18n/provider";
import { type ReactNode } from "react";
import { Link, useLocation } from "../portal-router";
import type { Session } from "../identity/api";
import { Icon } from "../ui/icon";
import { SectionPicker } from "../ui/section-picker";
import {
  localizedItems,
  currentItem,
  customerPrimary,
  customerSecondary,
  type WorkspaceItem,
} from "./nav-items";
import "../ui/nav-link.css";
import "./account.css";

/**
 * Customer workspace navigation (DESIGN §7.1, §7.3): from 1024 the 240 px
 * side list "Your account", sticky; below 1024 the "Account section"
 * picker above the page. Booster pages use the staff shell instead
 * (experience/customer-shell.tsx).
 */
export default function AccountNavigation({
  session,
  action,
}: {
  /** null while the session request is pending: the frame still renders (R-007). */
  session: Session | null;
  /** Sign out, shown only to an identity this workspace does not accept. */
  action: ReactNode;
}) {
  const { t } = useI18n("account");
  const { pathname } = useLocation();
  const booster = pathname.startsWith("/booster");
  const pending = session === null;
  const verified =
    !!session?.user &&
    session.portal === (booster ? "booster" : "customer") &&
    session.user.portal === session.portal &&
    !session.mfa_required &&
    session.capabilities.includes(booster ? "booster" : "account");
  if (!pending && !verified)
    return <div className="account-entry-action">{action}</div>;
  if (booster) return null;
  const primary = localizedItems(customerPrimary, t);
  const secondary = localizedItems(customerSecondary, t);
  const current = currentItem([...primary, ...secondary], pathname);
  const link = (item: WorkspaceItem) => (
    <Link
      key={item.to}
      to={item.to}
      className="navl"
      aria-current={item === current ? "page" : undefined}
    >
      <Icon name={item.icon} />
      <span>{item.label}</span>
    </Link>
  );
  const title = t("account:copy.yourAccount", { defaultValue: "Your account" });
  return (
    <>
      <aside className="ws-side">
        <nav aria-label={title} className="side">
          {primary.map(link)}
          <span className="side-h">
            {t("account:navigation.more", { defaultValue: "More" })}
          </span>
          {secondary.map(link)}
        </nav>
      </aside>
      <SectionPicker
        className="ws-pick"
        label={t("account:navigation.accountSection", {
          defaultValue: "Account section",
        })}
        items={[...primary, ...secondary].map((item) => ({
          to: item.to,
          label: item.label,
          current: item === current,
        }))}
      />
    </>
  );
}
