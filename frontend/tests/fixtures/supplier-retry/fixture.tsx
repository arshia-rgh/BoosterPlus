import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import ShopDeliveryPanel from "../../../app/shop/delivery";
import ShopQueue from "../../../app/shop/queue";
import { ActionVerificationDialog } from "../../../app/identity/action-verification-dialog";
import { supplierDelivery, customerSession } from "../supplier-shop/data";
import { fixtureSession } from "../seller-offer/data";
import { PageHeader } from "../../../app/ui/page-header";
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
        : sourceMode
          ? ""
          : "NOT_ENOUGH_SHOP_BALANCE";
const terminal = mode === "region" || mode === "owned";
const unknown = mode === "unknown" || mode === "source-unknown" || recovery;
const data = supplierDelivery(
  sourceOverrun
    ? "completed"
    : sourceUnselected
      ? "awaiting_payment"
      : terminal
        ? "failed"
        : unknown
          ? "unresolved"
          : "retryable",
  "id",
);
data.order_id = "01000000-0000-4000-8000-000000000192";
data.purchase.product.title = "86 Diamonds · Global";
data.order_state = sourceOverrun
  ? "completed"
  : sourceUnselected
    ? "awaiting_payment"
    : terminal
      ? "on_hold"
      : mode === "closed"
        ? "cancelled"
        : "in_progress";
if (data.supplier) {
  data.supplier.delayed =
    !sourceMode && !terminal && !unknown && mode !== "closed";
  if (sourceMode) data.supplier.testing = false;
  data.supplier.needs_review = terminal || recovery;
  data.supplier.failure_message = terminal
    ? (mode === "region"
        ? "This product isn’t available for the account’s region."
        : "This account already has this item.") +
      " Open Messages so support can review your options. Don’t place or pay for a replacement. Any refund will be recorded separately."
    : "";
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
const details = {
  procurement,
  version: 3,
  state: data.state,
  connection:
    sourceOverrun || recovery
      ? "fazercards-production"
      : sourceUnselected
        ? ""
        : "nexus-production",
  can_retry: !sourceMode && !terminal && !unknown && mode !== "closed",
  retry_blocked:
    mode === "closed"
      ? "payment_or_order_hold"
      : terminal || unknown
        ? "not_confirmed_safe"
        : "",
  disposition: terminal
    ? "terminal"
    : unknown
      ? "unknown"
      : sourceMode
        ? ""
        : "retry_balance",
  error_code: code,
  issue: recovery ? "recovery_review" : unknown ? "create_uncertain" : "",
  next_before: 0,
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
if (sourceMode && !sourceUnselected) {
  details.attempts = details.attempts.map((attempt) => ({
    ...attempt,
    state: sourceOverrun ? "completed" : "unresolved",
    http_status: sourceOverrun ? 200 : 0,
    disposition: sourceOverrun ? "complete" : "unknown",
    has_details: recovery,
  }));
}
declare global {
  interface Window {
    retryReviewRequests: {
      path: string;
      method: string;
      body: Record<string, unknown>;
    }[];
    finishRetryReview: () => void;
  }
}
if (mode === "history") {
  const first = details.attempts[0];
  if (first)
    details.attempts = [
      { ...first, id: "02000000-0000-4000-8000-000000000194", number: 3 },
      {
        ...first,
        id: "02000000-0000-4000-8000-000000000193",
        number: 2,
        error_code: "NOT_ENOUGH_STOCK",
        disposition: "retry",
      },
      first,
    ];
}
window.retryReviewRequests = [];
window.finishRetryReview = () => {};
const originalFetch = window.fetch.bind(window);
let verified = false;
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
  window.retryReviewRequests.push({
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
  if (path.endsWith("/mfa/verify")) {
    verified = true;
    return send({ recovery_codes: [] });
  }
  if (path === "/api/v1/admin/orders")
    return send({
      next: "",
      orders: ["retryable", "failed"].map((state, index) => ({
        id: `01000000-0000-4000-8000-00000000019${String(index)}`,
        version: 1,
        kind: "shop",
        state: index ? "on_hold" : "in_progress",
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
  if (path.endsWith("/supplier/retry")) {
    if (mode === "mfa" && !verified)
      return send({ code: "recent_auth_required" }, 403);
    if (mode === "low") return send({ code: "supplier_balance_low" }, 409);
    if (mode === "conflict") {
      details.can_retry = false;
      return send({ code: "supplier_retry_changed" }, 409);
    }
    if (mode === "lost") return send({ code: "unavailable" }, 503);
    if (mode === "submitting")
      await new Promise<void>((resolve) => {
        window.finishRetryReview = resolve;
      });
    details.state = "checking";
    details.can_retry = false;
    details.version++;
    data.state = "checking";
    data.version++;
    if (data.supplier) data.supplier.delayed = false;
    return send({ accepted: true }, 202);
  }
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
  if (path.endsWith("/check")) return send({ accepted: true }, 202);
  return send({ code: "unavailable" }, 503);
};
function View() {
  const [visible, setVisible] = useState(true);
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
      {mode === "queue" ? (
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
      )}
      <ActionVerificationDialog />
    </main>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <RouterProvider
    router={createBrowserRouter([{ path: "*", element: <View /> }])}
  />,
);
