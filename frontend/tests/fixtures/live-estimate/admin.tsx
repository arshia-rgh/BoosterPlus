// Production roots load the token layer first: it declares the cascade layer order.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// The admin root renders the site footer, which carries the base .icon size.
import "../../../app/ui/site-chrome.css";
// Real staff shell and style cascade; synthetic catalog, no live writes.
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import AdminShell from "../../../app/admin/shell";
import DynamicForm from "../../../app/catalog/dynamic-form";
import { configurationSchema } from "../../../app/catalog/model";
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
function Preview() {
  const service = configuration.services[0];
  if (!service) throw new Error("Missing synthetic service");
  return (
    <AdminShell session={session} title="Catalog editor">
      <main className="page catalog-page" id="main">
        <h1>Isolated catalog review</h1>
        <section className="catalog-preview">
          <h2>Saved draft preview</h2>
          <p>Synthetic catalog · no live changes</p>
          <DynamicForm
            config={configuration}
            service={service}
            releaseID="synthetic-staff-preview"
            slug="mobile-legends"
            stage="estimate"
            previewPath="/fixture/validate-preview"
          />
        </section>
      </main>
    </AdminShell>
  );
}
const router = createBrowserRouter([{ path: "*", Component: Preview }]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
