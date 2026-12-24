// Production roots load the token layer first: it declares the cascade
// layer order and the colour, spacing and z-index tokens. Every root also
// renders the site chrome, which carries the base .icon size.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import { StaffSlotsContext } from "../../../app/portal/staff-slots";
import { staffSlots } from "../../../app/admin/staff-slots";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router";
import Identity from "../../../app/identity/identity";
import { IdentityFrame } from "../../../app/identity/frame";
import CustomerShell from "../../../app/experience/customer-shell";
import AdminShell from "../../../app/admin/shell";
import Surface from "../../../app/experience/surface";
import { SiteHeader } from "../../../app/ui/site-chrome";
import WalletPage from "../../../app/wallet/page";
import BoosterWallet from "../../../app/wallet/booster";
import PersonWallet from "../../../app/wallet/person";
import { StaffAgreement } from "../../../app/earnings/staff-agreement";
import { ProAgreement } from "../../../app/earnings/pro-agreement";
import { ProEarnings } from "../../../app/earnings/pro-earnings";
import Finance from "../../../app/payments/finance";
import { financeTitle } from "../../../app/payments/finance-views";
import Directory from "../../../app/admin/directory";
import OperationsOverview from "../../../app/operations/overview";
import { TransferRecord } from "../../../app/payments/refunds";
import { SellerSettlementReview } from "../../../app/resale/seller-settlement";
import { LaterShopRefund } from "../../../app/shop/wallet-refund-admin";
import { SupplierDelivery } from "../../../app/shop/supplier-delivery";
import { SupplierResolution } from "../../../app/shop/supplier-resolution";
import { supplierDelivery } from "../supplier-shop/data";
import Checkout from "../../../app/payments/checkout";
import Composer from "../../../app/support/composer";
import type { Detail } from "../../../app/orders/model";
import { transfer, refundQuote } from "./data";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/workspace.css";
import "../../../app/ui/champagne.css";
import "../../../app/admin/admin.css";
import "../../../app/account/account.css";
import "../../../app/experience/experience.css";
import "../../../app/shop/shop.css";
import "../../../app/support/chat.css";
const portal = location.pathname.startsWith("/admin")
  ? "admin"
  : location.pathname.startsWith("/booster")
    ? "booster"
    : "customer";
document.body.dataset.portal = portal;
document.body.className = portal === "admin" ? "admin-app" : "storefront-app";
function ShopScene({ scene }: { scene: string }) {
  const pending = scene === "shop-before",
    failed = scene === "shop-failed" || scene === "shop-no-refund";
  const data = supplierDelivery(
    pending ? "pending" : failed ? "failed" : "completed",
    "id",
  );
  data.purchase = {
    ...data.purchase,
    amount_minor: "1234",
    supplier_quantity: "1",
    variant: { ...data.purchase.variant, unit_amount_minor: "1234" },
  };
  data.order_state = failed ? "on_hold" : pending ? "in_progress" : "completed";
  data.supplier = {
    ...data.supplier,
    state: data.state,
    testing: false,
    needs_review: false,
    codes_available: false,
    delayed: pending,
    resolution: failed ? "failed" : pending ? "" : "completed",
    failure_message: failed
      ? scene === "shop-no-refund"
        ? "We could not complete this delivery. No refund was issued with this decision because the payment evidence needs a separate review. Contact support if you need clarification."
        : "We could not complete this delivery. The approved amount was returned to your wallet."
      : "",
  };
  data.wallet_refund = {
    ...refundQuote,
    financial_status: scene === "shop-failed" ? "full" : "none",
    total_refunded_minor: scene === "shop-failed" ? "1234" : "0",
    refunded_cash_minor: scene === "shop-failed" ? "734" : "0",
    refunded_promo_minor: scene === "shop-failed" ? "500" : "0",
    last_refund_entry_id:
      scene === "shop-failed" ? "22200000-0000-4000-8000-000000000003" : "",
  };
  return (
    <section aria-label="Current delivery">
      <h2>Order delivery</h2>
      <SupplierDelivery data={data} admin={false} refresh={() => {}} />
    </section>
  );
}
function Screen() {
  const { pathname, search } = useLocation();
  const scene = new URLSearchParams(search).get("scene") ?? "";
  const staff = portal === "admin";
  const content = pathname.includes("/wallets/") ? (
    <PersonWallet />
  ) : pathname.includes("/earnings/") ||
    pathname.includes("/booster-earnings/") ? (
    // Each portal routes to its own page: staff #570, boosters #569.
    staff ? (
      <StaffAgreement />
    ) : (
      <ProAgreement />
    )
  ) : pathname.endsWith("/earnings") ? (
    <ProEarnings />
  ) : /^\/admin\/finance(\/[a-z-]+)?$/.test(pathname) ? (
    // Finance views are sub-routes, /admin/finance/<view> (03 §3.1). The
    // route's Identity frame titles every view "Finance" (#570 board).
    <>
      <h1>{financeTitle(undefined)}</h1>
      <Finance />
    </>
  ) : pathname === "/admin/customers" ? (
    <Directory />
  ) : pathname === "/admin/team/boosters" ? (
    <Directory audience="booster" />
  ) : pathname === "/admin/team/staff" ? (
    <Directory audience="admin" />
  ) : pathname === "/admin" ? (
    <OperationsOverview />
  ) : scene === "proof" ? (
    <>
      <h2>Internal shop delivery evidence</h2>
      <div className="chat-workspace embedded-chat booster-chat">
        <div className="chat-room">
          <header className="chat-room-header">
            <div className="chat-title">
              <h2>Order messages</h2>
              <span>Synthetic conversation · staff evidence review</span>
            </div>
          </header>
          <div className="chat-connection">Isolated conversation fixture</div>
          <div className="chat-history">
            <p>Review the recorded delivery before saving internal proof.</p>
          </div>
          <div className="chat-form-toolbar" />
          <Composer
            base="/admin/conversations/shop"
            admin
            proofAllowed
            proofVisibility="internal"
            unavailable={false}
            done={() => {}}
            fail={() => {}}
          />
        </div>
      </div>
    </>
  ) : scene === "refund" ? (
    <>
      <h2>Refund review</h2>
      <TransferRecord
        record={transfer}
        admin
        owner
        reload={() => {}}
        refreshing={false}
      />
    </>
  ) : scene === "refund-dialog" ? (
    <>
      <h2>Refund review</h2>
      <TransferRecord
        record={transfer}
        admin
        owner
        reload={() => {}}
        refreshing={false}
        compactReview
      />
    </>
  ) : scene === "seller-credit" ? (
    <>
      <h2>Seller earnings</h2>
      <TransferRecord
        record={{ ...transfer, kind: "seller_payout" }}
        admin
        owner
        reload={() => {}}
        refreshing={false}
      />
    </>
  ) : scene === "settlement" ? (
    <>
      <h2>Seller earnings</h2>
      <h3>Consignment proceeds</h3>
      <article className="transfer-record">
        <SellerSettlementReview
          transfer={{ ...transfer, kind: "seller_payout" }}
          reload={() => {}}
          refreshing={false}
        />
      </article>
    </>
  ) : scene === "later-refund" ? (
    // The product renders this inside the order's delivery section (h2).
    <>
      <h2>Order delivery</h2>
      <LaterShopRefund order="synthetic-order" changed={() => {}} />
    </>
  ) : scene === "staff-failure" ? (
    <SupplierResolution
      orderID="synthetic-order"
      version={2}
      value={{
        state: "",
        version: 1,
        order_version: 3,
        can_claim_manual: true,
        can_complete: false,
        can_fail: true,
        blocked: "",
        proof_message_id: "",
        note: "",
        customer_message: "",
        uncertain_outcome: false,
        wallet_refund: { ...refundQuote, financial_status: "none" },
      }}
      disabled={false}
      refresh={() => {}}
      notice={() => {}}
    />
  ) : scene.startsWith("shop-") ? (
    <ShopScene scene={scene} />
  ) : scene.startsWith("checkout") ? (
    <Checkout
      detail={
        {
          order: { id: "synthetic-order", state: "awaiting_payment" },
          contract: {
            id: "contract",
            payment_state: "unissued",
            data: { currency: "USD", amount_minor: "1234", lines: [] },
          },
        } as unknown as Detail
      }
      admin={false}
      changed={() => {}}
    />
  ) : portal === "booster" ? (
    <BoosterWallet />
  ) : (
    <WalletPage />
  );
  const title =
    pathname === "/admin"
      ? "Overview"
      : pathname.includes("/team/")
        ? "Team"
        : pathname.endsWith("customers")
          ? "Customers"
          : staff
            ? "Finance"
            : pathname.includes("earnings")
              ? "Your earnings"
              : scene
                ? "Your order"
                : "Your wallet";
  return (
    <>
      <div
        style={{
          background: "#fff4c7",
          color: "#31270b",
          padding: "8px 16px",
          fontSize: 12,
        }}
      >
        SYNTHETIC ISOLATED UI REVIEW · no real funds · current implementation
      </div>
      {!staff && <SiteHeader />}
      <IdentityFrame value={staff ? AdminShell : CustomerShell}>
        {staff ? (
          <Identity title={title} capability="admin">
            {content}
          </Identity>
        ) : (
          <Surface kind="workspace">
            <Identity
              title={title}
              capability={portal === "booster" ? "booster" : "account"}
            >
              {content}
            </Identity>
          </Surface>
        )}
      </IdentityFrame>
    </>
  );
}
const routes = [
  "/admin/finance/wallets/:id",
  "/admin/finance/booster-earnings/:id",
  "/admin/finance/:view",
  "/booster/earnings/:id",
  "*",
].map((path) => ({ path, element: <Screen /> }));
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <StaffSlotsContext value={staffSlots}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </StaffSlotsContext>,
  );
