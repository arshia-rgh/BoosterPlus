// Same stylesheet order as the app roots: tokens.css declares the cascade
// layer order, so it loads before any component stylesheet.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Every app root loads the site chrome, which holds the global icon sizes.
import "../../../app/ui/site-chrome.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { StaffSlotsContext } from "../../../app/portal/staff-slots";
import { staffSlots } from "../../../app/admin/staff-slots";
import { createBrowserRouter, RouterProvider } from "react-router";
import ShopDeliveryPanel from "../../../app/shop/delivery";
import ShopQueue from "../../../app/shop/queue";
import { ActionVerificationDialog } from "../../../app/identity/action-verification-dialog";
import { supplierDelivery, customerSession } from "../supplier-shop/data";
import { fixtureSession } from "../seller-offer/data";
import { PageHeader } from "../../../app/ui/page-header";
import { AuthorizedIdentity } from "../../../app/identity/frame";
import type { Session } from "../../../app/identity/api";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/admin/admin.css";
import "../../../app/shop/shop.css";

const params = new URLSearchParams(location.search);
const mode = params.get("state") ?? "balance";
const recovery = mode === "source-recovery";
const admin = location.pathname.startsWith("/admin");
const sourceMode = mode.startsWith("source-");
const sourceOverrun = mode === "source-overrun";
const sourceUnselected = mode === "source-unselected";
document.body.dataset.portal = admin ? "admin" : "customer";
const code =
  mode === "region"
    ? "REGION_RESTRICTED"
    : mode === "owned"
      ? "PRODUCT_ALREADY_BOUGHT"
      : mode === "unknown" || mode === "source-unknown"
        ? "DELIVERY_UNCONFIRMED"
        : sourceMode || mode === "partial"
          ? ""
          : "NOT_ENOUGH_SHOP_BALANCE";
const unknown = mode === "unknown" || mode === "source-unknown" || recovery;
// Internal supplier state (staff only). Customers receive the masked
// projection below, exactly as the backend serves it.
const internal = sourceOverrun
  ? "completed"
  : sourceUnselected
    ? "awaiting_payment"
    : recovery
      ? "held"
      : unknown
        ? "unresolved"
        : mode === "partial"
          ? "partial"
          : "failed";
const data = supplierDelivery(
  admin
    ? internal
    : ["completed", "awaiting_payment"].includes(internal)
      ? internal
      : "pending",
  "id",
);
data.order_id = "01000000-0000-4000-8000-000000000192";
data.purchase.product.title = "86 Diamonds · Global";
data.order_state = sourceOverrun
  ? "completed"
  : sourceUnselected
    ? "awaiting_payment"
    : mode === "closed"
      ? "cancelled"
      : "in_progress";
if (data.supplier) {
  data.supplier.delayed =
    !sourceOverrun && !sourceUnselected && mode !== "closed";
  if (sourceMode) data.supplier.testing = false;
  data.supplier.needs_review = admin && !sourceOverrun && !sourceUnselected;
  data.supplier.failure_message = "";
  if (!admin) data.supplier.delivered = "";
}
const procurement = sourceOverrun
  ? {
      stage: "selected",
      offer_id:
        "fazercards:synthetic-86-diamonds-global-" + "reference-".repeat(8),
      selected_at: "2026-10-28T09:00:00Z",
      ceiling_usd: "2",
      actual_usd: "2.234567890123456789",
      variance_usd: "0.234567890123456789",
    }
  : mode === "source-unknown" || recovery
    ? {
        stage: "selected",
        offer_id: "synthetic-legacy-pack-86",
        ceiling_usd: "2",
      }
    : sourceUnselected
      ? { stage: "awaiting_payment" }
      : undefined;
const classification = sourceOverrun
  ? "supplier_cost_review"
  : sourceUnselected
    ? "awaiting_payment"
    : unknown
      ? "outcome_uncertain"
      : mode === "partial"
        ? "partial_delivery"
        : mode === "region"
          ? "supplier_rejected"
          : mode === "owned"
            ? "supplier_failed"
            : "insufficient_balance";
const explanations: Record<string, string> = {
  supplier_cost_review:
    "The supplier charged more than this order’s purchase limit. The customer total is unchanged; the difference is PLAYORA’s cost. Review the charge.",
  awaiting_payment:
    "Waiting for verified customer payment. Nothing has been purchased.",
  outcome_uncertain:
    "A purchase request was sent but its result is unknown; the supplier may still deliver. Do not deliver again until the supplier confirms the outcome. Status checks are read-only.",
  partial_delivery:
    "The supplier delivered only part of the order. Do not buy the remainder again without confirming exactly what was delivered.",
  supplier_rejected:
    "The supplier refused the purchase request, so this request bought nothing. It will not be sent again. Deliver manually, or mark the order failed with a reason the customer will see.",
  supplier_failed:
    "The supplier reports this order as failed, cancelled or refunded. Confirm with the supplier that nothing was delivered before delivering manually.",
  insufficient_balance:
    "The supplier refused the purchase because the supplier account balance was too low. It will not be sent again, even after funding. Deliver manually, or mark the order failed with a reason the customer will see.",
};
const claimed = !sourceUnselected;
const details = {
  procurement,
  version: 3,
  state: internal,
  connection:
    sourceOverrun || recovery
      ? "fazercards-production"
      : sourceUnselected
        ? ""
        : "nexus-production",
  attention: {
    needed: !sourceUnselected && mode !== "closed",
    classification,
    explanation: explanations[classification] ?? "",
    customer_status:
      mode === "closed"
        ? "closed"
        : sourceOverrun
          ? "completed"
          : sourceUnselected
            ? "awaiting_payment"
            : "processing",
    create_claimed: claimed,
    ...(claimed ? { create_claimed_at: "2026-10-25T08:00:00Z" } : {}),
    outcome_known: !unknown,
    duplicate_risk:
      claimed &&
      (unknown || ["partial", "owned"].includes(mode) || sourceOverrun),
    ...(mode === "owned"
      ? { provider_order_id: "101", provider_status: "failed" }
      : {}),
    ...(code
      ? { error_code: code, http_status: mode === "owned" ? 0 : 400 }
      : {}),
    updated_at: "2026-10-25T08:02:00Z",
  },
  disposition: unknown ? "unknown" : sourceMode ? "" : "retry_balance",
  error_code: code,
  issue: recovery
    ? "create_uncertain_review"
    : unknown
      ? "create_uncertain"
      : "",
  next_before: 0,
  resolution: {
    wallet_refund: {
      user_id: "synthetic-customer",
      remaining_minor: "575",
      remaining_cash_minor: "575",
      remaining_promo_minor: "0",
      review_token: "reviewed-refund-sources",
      credited_minor: "0",
    },
    state: "",
    version: 0,
    order_version: 4,
    can_claim_manual: ["balance", "region"].includes(mode),
    can_complete: !sourceUnselected && mode !== "closed",
    can_fail: !sourceUnselected && mode !== "closed",
    blocked:
      mode === "closed"
        ? "order_closed"
        : sourceUnselected
          ? "awaiting_payment"
          : "",
    proof_message_id: "",
    note: "",
    customer_message: "",
    uncertain_outcome:
      claimed && (unknown || ["partial", "owned"].includes(mode)),
  },
  attempts: [
    {
      id: "02000000-0000-4000-8000-000000000192",
      number: 1,
      state: "rejected",
      error_code: code,
      http_status: 400,
      disposition: "retry_balance",
      has_details: true,
      created_at: "2026-10-25T08:00:00Z",
      updated_at: "2026-10-25T08:02:00Z",
    },
  ],
};
if (sourceUnselected) details.attempts = [];
if ((sourceMode || unknown || mode === "partial") && !sourceUnselected) {
  details.attempts = details.attempts.map((attempt) => ({
    ...attempt,
    state: sourceOverrun
      ? "completed"
      : mode === "partial"
        ? "partially_completed"
        : "unresolved",
    http_status: sourceOverrun ? 200 : 0,
    disposition: sourceOverrun ? "complete" : "unknown",
    has_details: recovery || mode === "unknown",
  }));
}
declare global {
  interface Window {
    attentionRequests: {
      path: string;
      method: string;
      body: Record<string, unknown>;
    }[];
    finishAttentionRequest: () => void;
  }
}
if (mode === "history") {
  // Obligations from releases before single submission may hold several
  // historical attempts; they are shown read-only.
  const first = details.attempts[0];
  if (first)
    details.attempts = [
      { ...first, id: "02000000-0000-4000-8000-000000000193", number: 2 },
      first,
    ];
}
window.attentionRequests = [];
window.finishAttentionRequest = () => {};
const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
    location.href,
  );
  if (url.origin !== location.origin)
    throw new Error("External access is forbidden in this fixture");
  if (!url.pathname.startsWith("/api/v1/")) return originalFetch(input, init);
  const path = url.pathname,
    body = (
      typeof init?.body === "string" ? JSON.parse(init.body) : {}
    ) as Record<string, unknown>;
  window.attentionRequests.push({
    path,
    method: init?.method ?? "GET",
    body,
  });
  const send = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  if (path.endsWith("/session"))
    return send(admin ? fixtureSession : customerSession);
  if (path === "/api/v1/admin/orders")
    return send({
      next: "",
      orders: ["failed", "unresolved"].map((state, index) => ({
        id: `01000000-0000-4000-8000-00000000019${String(index)}`,
        version: 1,
        kind: "shop",
        state: "in_progress",
        slug: "mobile-legends",
        service: "shop",
        package: "",
        variant: "",
        game_name: "Mobile Legends",
        created_at: "2026-10-25T08:00:00Z",
        updated_at: "2026-10-25T08:02:00Z",
        accepted_price: { currency: "USD", amount_minor: "575" },
        staff: {
          customer_id: "synthetic",
          assigned_id: "",
          payment_state: "paid",
          delivery_state: state,
          supplier_delivery: true,
          supplier_attention: true,
        },
      })),
    });
  if (path.endsWith("/shop")) {
    if (data.version > 1)
      await new Promise((resolve) =>
        setTimeout(resolve, mode === "refreshing" ? 1100 : 180),
      );
    return send(data);
  }
  if (path.endsWith("/supplier"))
    return mode === "forbidden"
      ? send({ code: "forbidden" }, 403)
      : send(details);
  if (path.endsWith("/diagnostics"))
    return send({
      attempt_id: body.attempt_id,
      responses: [
        {
          errorCode: code,
          errorMessage: "The shop balance is insufficient to cover this order.",
          errorId: "019473a2-7c3f-7000-8000-000000000001",
          extraDetail: "A long diagnostic reference " + "reference-".repeat(35),
          deliveryData: "[redacted]",
        },
      ],
      unavailable: false,
    });
  if (path.endsWith("/supplier/resolve") && body.action === "fail") {
    details.resolution.state = "failed";
    details.resolution.can_fail = false;
    details.resolution.can_complete = false;
    details.resolution.order_version++;
    details.resolution.customer_message = String(body.customer_message);
    details.resolution.wallet_refund.credited_minor =
      body.refund === true ? String(body.refund_minor) : "0";
    if (body.refund === true)
      details.resolution.wallet_refund.remaining_minor = "0";
    return send({ accepted: true });
  }
  if (path.endsWith("/check")) return send({ accepted: true }, 202);
  return send({ code: "unavailable" }, 503);
};
const adminSession: Session = {
  ...fixtureSession,
  portal: "admin",
  user: { ...fixtureSession.user, portal: "admin", role: "owner" },
  capabilities: ["admin", "owner"],
  mfa_required: false,
};
function View() {
  const [visible, setVisible] = useState(true);
  const content =
    mode === "queue" ? (
      <ShopQueue />
    ) : (
      <ShopDeliveryPanel
        id={data.order_id}
        admin={admin}
        visible={visible}
        changed={() => {
          setVisible(false);
          setTimeout(
            () => {
              setVisible(true);
            },
            mode === "refreshing" ? 700 : 100,
          );
        }}
      />
    );
  return (
    <main
      className="page identity-page"
      data-portal={admin ? "admin" : "customer"}
      style={{ maxWidth: 1000, marginInline: "auto" }}
    >
      <PageHeader
        title="Order 01000000"
        eyebrow={
          admin
            ? "Admin workspace · Shop delivery"
            : "My orders · Shop delivery"
        }
      />
      <h2>Delivery</h2>
      {admin ? (
        <AuthorizedIdentity
          value={{ session: adminSession, refresh: async () => {} }}
        >
          {content}
        </AuthorizedIdentity>
      ) : (
        content
      )}
      <ActionVerificationDialog />
    </main>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <StaffSlotsContext value={staffSlots}>
    <RouterProvider
      router={createBrowserRouter([{ path: "*", element: <View /> }])}
    />
  </StaffSlotsContext>,
);
