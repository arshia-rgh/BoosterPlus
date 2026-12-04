// Synthetic only: all application requests are handled in this page.
// Same stylesheet order as the app roots: tokens.css declares the cascade
// layer order, so it loads before any component stylesheet.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Every app root loads the site chrome, which holds the global icon sizes.
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  Link,
  Outlet,
  RouterProvider,
} from "react-router";
import AdminShell from "../../../app/admin/shell";
import { PageHeader, PageTitleProvider } from "../../../app/ui/page-header";
import { RouteFocus } from "../../../app/ui/route-focus";
import { AuthorizedIdentity } from "../../../app/identity/frame";
import type { Session } from "../../../app/identity/api";
import { ShopProductEditor } from "../../../app/shop/editor";
import type { Draft } from "../../../app/shop/model";
import type {
  RoutingCatalog,
  RoutingSource,
} from "../../../app/suppliers/routing-api";
import { routingCatalog, routingSource } from "../suppliers/routing";
import { supplierProduct } from "../supplier-shop/data";
import { supplierLibrary } from "../suppliers/data";
import { fixtureSession } from "../seller-offer/data";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/admin/admin.css";
document.body.dataset.portal = "admin";
const session = {
  ...fixtureSession,
  capabilities: ["admin", "owner"],
} as Session;
const stage = new URLSearchParams(location.search).get("stage") ?? "ready";
let catalog = routingCatalog();
const second = routingSource();
second.reference = {
  ...second.reference,
  connection: "fazercards-production",
  product_id: "fz-topup:one",
  offer_id: "fz-offer",
  link_id: "fz-link",
  reviewed_fields: second.offer.fields,
};
second.offer = {
  ...second.offer,
  id: "fz-offer",
  fields: second.offer.fields.map((field) => ({
    ...field,
    id: "uid",
    label: "Player number",
  })),
};
second.reference.reviewed_fields = second.offer.fields;
second.issues = ["conditions_not_reviewed", "input_semantics_need_review"];
// One product has one supplier offer; "mixed" shows a draft made before that
// rule, which links a second provider.
if (stage === "mixed") catalog.sources.push(second);
if (stage === "long") {
  for (const source of catalog.sources) {
    source.name = "SyntheticOfferForResponsiveReviewWithoutSpaces".repeat(3);
    source.offer.name =
      "86 Diamonds · Extended regional terms for this example";
    source.offer.instruction =
      "Confirm the exact game edition, region, bonus and account requirements. ".repeat(
        4,
      );
  }
}
if (stage === "stale" && catalog.sources[0]) catalog.sources[0].changed = true;
if (stage === "blocked" && catalog.sources[0]) {
  catalog.sources[0].blocked = true;
  catalog.sources[0].issues.push("unsupported_source_requirements");
}
const publicProduct = supplierProduct("id");
let draft: Draft = {
  id: catalog.product_id,
  game_id: catalog.game_id,
  slug: "86-diamonds",
  game: "Mobile Legends",
  version: catalog.version,
  state: "published",
  draft: { ...publicProduct.definition, title: catalog.title },
  current_release: "published-legacy-fixture",
  stocks: [],
  updated_at: "2026-10-26T10:00:00Z",
};
declare global {
  interface Window {
    routingRequests: { method: string; path: string; body: unknown }[];
  }
}
window.routingRequests = [];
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
  const method = init?.method ?? "GET",
    path = url.pathname;
  const body: unknown =
    typeof init?.body === "string" ? JSON.parse(init.body) : null;
  window.routingRequests.push({ method, path, body });
  const send = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  if (path.endsWith("/session")) return send(session);
  if (path === "/api/v1/admin/seller-discounts")
    return send({ pending_count: 0 });
  if (path.endsWith("/releases")) return send({ items: [], next: 0 });
  if (path.endsWith("/library")) return send(supplierLibrary());
  if (path.endsWith("/routing/source")) return send(second);
  if (path.endsWith("/routing/adopt")) {
    draft = {
      ...draft,
      version: draft.version + 1,
      draft: { ...draft.draft, reviewed: false },
    };
    catalog = { ...catalog, version: draft.version, mode: "shared" };
    return send(draft);
  }
  if (path.endsWith("/routing")) {
    if (method === "GET")
      return stage === "read-error"
        ? send({ code: "shop_unavailable" }, 503)
        : send(catalog);
    if (stage === "conflict") return send({ code: "shop_conflict" }, 409);
    if (stage === "save-error")
      return send(
        {
          code: "shop_invalid",
          issues: [
            {
              path: "routing.fields",
              message: "Review the current source fields before saving.",
            },
          ],
        },
        422,
      );
    const request = body as {
      version: number;
      identity: RoutingCatalog["identity"];
      fields: RoutingCatalog["fields"];
      sources: RoutingSource["reference"][];
      pricing: RoutingCatalog["pricing"];
    };
    if (request.version !== catalog.version)
      return send({ code: "shop_conflict" }, 409);
    catalog = {
      ...catalog,
      version: catalog.version + 1,
      identity: request.identity,
      fields: request.fields,
      pricing: request.pricing,
      sources: request.sources.map((reference) => {
        const source = catalog.sources.find(
          (item) =>
            item.reference.connection === reference.connection &&
            item.reference.offer_id === reference.offer_id,
        );
        if (!source) throw new Error("Synthetic source missing");
        return {
          ...source,
          reference: { ...reference, link_version: reference.link_version + 1 },
          changed: false,
        };
      }),
    };
    draft = { ...draft, version: catalog.version };
    return send(catalog);
  }
  if (path === `/api/v1/admin/shop/products/${catalog.product_id}`)
    return send(draft);
  if (path.endsWith("/publish"))
    return send(
      {
        code: "shop_invalid",
        issues: [
          {
            path: "supplier",
            message: "Shared-source publication is not ready.",
          },
        ],
      },
      422,
    );
  return send({ code: "not_found" }, 404);
};
function Page() {
  return (
    <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
      <AdminShell session={session} title="Product sourcing">
        <main id="main" className="page identity-page" data-portal="admin">
          {/* As in the app: the Identity frame's PageTitleProvider, so the
              record's title is the page's single h1 (round 12, L4). */}
          <PageTitleProvider>
            <PageHeader title="Product sourcing" eyebrow="Admin workspace" />
            <p className="eyebrow">
              Isolated review · synthetic data · no external requests
            </p>
            <ShopProductEditor />
          </PageTitleProvider>
        </main>
      </AdminShell>
    </AuthorizedIdentity>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  <RouterProvider
    router={createBrowserRouter([
      {
        element: (
          <>
            <RouteFocus />
            <Outlet />
          </>
        ),
        children: [
          { path: "/admin/shop/:id", element: <Page /> },
          {
            path: "/admin/shop",
            element: (
              <main id="main">
                <h1>Private shop catalog</h1>
                <Link to="/admin/shop/product-86?section=routing&stage=ready">
                  Open the product
                </Link>
              </main>
            ),
          },
        ],
      },
    ])}
  />,
);
