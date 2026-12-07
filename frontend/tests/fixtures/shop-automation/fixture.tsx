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
import { AuthorizedIdentity } from "../../../app/identity/frame";
import type { Session } from "../../../app/identity/api";
import { ShopAutomation } from "../../../app/suppliers/automation";
import {
  SupplierResolution,
  resolutionSchema,
} from "../../../app/shop/supplier-resolution";
import { SupplierDelivery } from "../../../app/shop/supplier-delivery";
import { fixtureSession } from "../seller-offer/data";
import { supplierDelivery } from "../supplier-shop/data";
import type { AutomationRule } from "../../../app/suppliers/automation-model";
import type { z } from "../../../app/validation";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/admin/admin.css";
import "../../../app/suppliers/suppliers.css";
import "../../../app/shop/supplier-attention.css";
const mode = new URLSearchParams(location.search).get("view") ?? "automation";
const session: Session = {
  ...fixtureSession,
  portal: "admin",
  user: { ...fixtureSession.user, portal: "admin", role: "owner" },
  capabilities: ["admin", "owner"],
  mfa_required: false,
};
document.body.dataset.portal = mode === "customer" ? "customer" : "admin";
const rule: AutomationRule = {
  game_id: "synthetic-mlbb",
  game: "Mobile Legends",
  supported: true,
  version: 3,
  enabled: true,
  markup_bps: 1500,
  templates: {
    diamonds: "synthetic-diamonds",
    weekly_pass: "synthetic-weekly",
  },
  template_titles: {
    diamonds: "86 Diamonds · Global",
    weekly_pass: "Weekly Diamond Pass · Global",
  },
  updated_at: "2026-10-28T12:00:00Z",
  last_run_at: "2026-10-28T12:00:00Z",
  summary: { published: 12, updated: 28, exceptions: 2 },
  issue: "",
};
const resolution: z.infer<typeof resolutionSchema> = {
  state: mode === "manual" ? "processing" : "",
  version: 1,
  order_version: 8,
  can_claim_manual: mode !== "manual" && mode !== "uncertain",
  can_complete: mode === "manual",
  can_fail: true,
  blocked: "",
  proof_message_id: "",
  note: "",
  customer_message: "",
  uncertain_outcome: mode === "uncertain",
};
const products = [
  { id: "synthetic-diamonds", title: "86 Diamonds · Global" },
  { id: "synthetic-weekly", title: "Weekly Diamond Pass · Global" },
].map((item) => ({
  ...item,
  supplier: true,
  game_id: rule.game_id,
  game: rule.game,
  slug: "mobile-legends",
  version: 1,
  state: "published",
  updated_at: rule.updated_at,
}));
declare global {
  interface Window {
    shopAutomationRequests: {
      path: string;
      method: string;
      body: Record<string, unknown>;
    }[];
  }
}
window.shopAutomationRequests = [];
const originalFetch = fetch.bind(window);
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
  const body = (
    typeof init?.body === "string" ? JSON.parse(init.body) : {}
  ) as Record<string, unknown>;
  const path = url.pathname,
    method = init?.method ?? "GET";
  window.shopAutomationRequests.push({ path, method, body });
  const send = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  if (path.endsWith("/session")) return send(session);
  if (path === "/api/v1/admin/shop/automation") return send({ rules: [rule] });
  if (path === "/api/v1/admin/shop/automation/synthetic-mlbb/run")
    return send({ queued: true }, 202);
  if (path === "/api/v1/admin/shop/automation/synthetic-mlbb") {
    Object.assign(rule, body, { version: rule.version + 1 });
    return send(rule);
  }
  if (path === "/api/v1/admin/shop/products")
    return send({
      items: products.filter((item) =>
        item.title
          .toLowerCase()
          .includes((url.searchParams.get("q") ?? "").toLowerCase()),
      ),
      next: "",
    });
  if (path.endsWith("/supplier/resolve")) {
    resolution.state =
      body.action === "claim_manual"
        ? "processing"
        : body.action === "complete"
          ? "completed"
          : "failed";
    resolution.note = String(body.note);
    resolution.customer_message =
      typeof body.customer_message === "string" ? body.customer_message : "";
    resolution.version++;
    resolution.order_version++;
    resolution.can_claim_manual = false;
    resolution.can_complete = resolution.state === "processing";
    resolution.can_fail = resolution.state === "processing";
    return send({ accepted: true }, 202);
  }
  if (path.endsWith("/supplier/recipient"))
    return send({
      order_id: "synthetic-order",
      fields: [
        { id: "player", label: "Player ID", secret: false, value: "123456789" },
        { id: "server", label: "Server ID", secret: false, value: "1234" },
        {
          id: "password",
          label: "Game password",
          secret: true,
          value: "synthetic-private",
        },
      ],
    });
  if (path === "/api/v1/admin/conversations")
    return send({
      id: "synthetic-thread",
      booster_shared: false,
      kind: "order",
      order_id: "synthetic-order",
      linked_order_id: "",
      subject: "Shop delivery",
      slug: "mobile-legends",
      state: "open",
      version: 1,
      sequence: 0,
      unread: 0,
      updated_at: rule.updated_at,
      created_at: rule.updated_at,
    });
  if (path.endsWith("/messages"))
    return send({ messages: [], next: 0, latest: 0 });
  return send({ code: "not_found" }, 404);
};
function View() {
  const [revision, setRevision] = useState(0),
    [notice, setNotice] = useState("");
  const data = supplierDelivery("failed", "id");
  data.purchase.product.title = "86 Diamonds · Global";
  if (data.supplier) {
    data.supplier.testing = false;
    data.supplier.delayed = true;
    data.supplier.failure_message = "INTERNAL_NEXUS_REGION_RESTRICTED";
  }
  return (
    <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
      <main
        className="page identity-page supplier-library"
        style={{ maxWidth: 1050, marginInline: "auto" }}
      >
        <h1>{mode === "automation" ? "Supplier catalog" : "Shop delivery"}</h1>
        <p role="status">{notice}</p>
        {mode === "automation" ? (
          <ShopAutomation
            accessLost={() => {
              setNotice("Sign in again.");
            }}
          />
        ) : mode === "customer" ? (
          <SupplierDelivery data={data} admin={false} refresh={() => {}} />
        ) : (
          <SupplierResolution
            key={revision}
            orderID="synthetic-order"
            version={4}
            value={{ ...resolution }}
            disabled={false}
            refresh={() => {
              setRevision((value) => value + 1);
            }}
            notice={setNotice}
          />
        )}
      </main>
    </AuthorizedIdentity>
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
