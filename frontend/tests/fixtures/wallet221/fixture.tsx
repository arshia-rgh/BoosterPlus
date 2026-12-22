// Production roots load the token layer first: it declares the cascade
// layer order and the colour, spacing and z-index tokens. Every root also
// renders the site chrome, which carries the base .icon size.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router";
import { AuthorizedIdentity } from "../../../app/identity/frame";
import { type Session } from "../../../app/identity/api";
import CustomerActivity from "../../../app/account/activity";
import { SiteHeader } from "../../../app/ui/site-chrome";
import AccountOverview from "../../../app/account/overview";
import AccountNavigation from "../../../app/account/navigation";
import WalletPage from "../../../app/wallet/page";
import { OwnerWalletSettings } from "../../../app/wallet/finance";
import { WithdrawalQueue } from "../../../app/wallet/finance-withdrawals";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/workspace.css";
import "../../../app/ui/champagne.css";
import "../../../app/account/account.css";

const admin = window.location.pathname.startsWith("/admin");
const loggedIn = !new URLSearchParams(location.search).has("anonymous");
document.body.dataset.portal = admin ? "admin" : "customer";
document.body.className = "storefront-app";
const portal = admin ? "admin" : "customer";
const session: Session = {
  portal,
  csrf_token: "x".repeat(48),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: admin ? ["admin", "owner"] : ["account"],
  terms_version: "1",
  terms_url: "/terms",
  user: loggedIn
    ? {
        id: admin ? "staff" : "customer",
        portal,
        email: "fixture@example.test",
        display_name: "Fixture",
        role: admin ? "owner" : "customer",
        staff_alias: "",
        suspended: false,
        mfa_enabled: admin,
        notify_updates: false,
      }
    : null,
};
function Screen() {
  const location = useLocation();
  const account = location.pathname === "/account";
  const publicSurface =
    location.pathname === "/" || location.pathname.startsWith("/games/");
  return (
    <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
      {!admin && (
        <>
          <SiteHeader />
          {publicSurface ? (
            <CustomerActivity />
          ) : (
            <CustomerActivity session={session} />
          )}
        </>
      )}
      <div
        className={
          admin
            ? "admin-workspace"
            : publicSurface
              ? "public-shell"
              : "account-layout customer-shell"
        }
        style={{ maxWidth: 1200, margin: "auto" }}
      >
        {!admin && loggedIn && !publicSurface && (
          <AccountNavigation session={session} action={null} />
        )}
        <main
          id="main"
          className={admin ? "catalog-page" : "customer-workspace"}
          style={{ padding: "1rem", minWidth: 0 }}
        >
          <h1>
            {admin
              ? "Finance"
              : account
                ? "Your account"
                : loggedIn
                  ? "Your wallet"
                  : "Welcome"}
          </h1>
          {admin ? (
            location.search.includes("settings") ? (
              <OwnerWalletSettings />
            ) : (
              <WithdrawalQueue />
            )
          ) : loggedIn ? (
            account ? (
              <AccountOverview />
            ) : (
              <WalletPage />
            )
          ) : (
            <p>Sign in to view your account.</p>
          )}
        </main>
      </div>
    </AuthorizedIdentity>
  );
}
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <RouterProvider
      router={createBrowserRouter([{ path: "*", element: <Screen /> }])}
    />,
  );
