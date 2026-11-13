// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// FEATURED207: real staff shell and promotion editor with a synthetic catalog.
// Draft changes stay in page memory; nothing is saved or published.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import AdminShell from "../../../app/admin/shell";
import PromotionEditor from "../../../app/catalog/promotion-editor";
import { configurationSchema } from "../../../app/catalog/model";
import type { Promotion } from "../../../app/catalog/discovery-model";
import { sessionSchema } from "../../../app/identity/api";
import { fixtureSession } from "../seller-offer/data";
import prepared from "../mlbb-catalog/configuration.json";
import "../../../app/styles.css";
import "../../../app/admin/admin.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/catalog/admin-workspace.css";

const configuration = configurationSchema.parse(prepared.configuration);
const session = sessionSchema.parse({
  ...fixtureSession,
  capabilities: ["admin", "owner"],
});
const pack = configuration.packages[0];
const initial: Promotion = {
  key: "offer_fixture",
  title: "Weekend rank push",
  description: "Two ranks with a reviewed booster.",
  enabled: false,
  target: "package",
  package: pack?.key ?? "",
  variant: pack?.variants[0]?.key ?? "",
  listing_id: "",
  release_id: "",
  coupon_code: "",
  coupon_version: 0,
  starts_at: "2026-10-30T12:00:00Z",
  ends_at: "2026-11-06T12:00:00Z",
  priority: 10,
  show_quantity: false,
};
function Preview() {
  const [value, setValue] = useState<Promotion[]>([initial]);
  return (
    <AdminShell session={session} title="Catalog editor">
      <main className="page catalog-page" id="main">
        <h1>Isolated featured offer editor</h1>
        <PromotionEditor
          config={configuration}
          slug="mobile-legends"
          value={value}
          change={setValue}
        />
        <output aria-label="Draft offers">{JSON.stringify(value)}</output>
      </main>
    </AdminShell>
  );
}
const router = createBrowserRouter([{ path: "*", Component: Preview }]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
