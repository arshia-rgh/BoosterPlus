import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import AdminShell from "../../../app/admin/shell";
import { ArticleEditor } from "../../../app/news/editor";
import { sessionSchema } from "../../../app/identity/api";
import { fixtureSession } from "../seller-offer/data";
import "../../../app/styles.css";
import "../../../app/admin/admin.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/catalog/admin-workspace.css";

const session = sessionSchema.parse({
  ...fixtureSession,
  capabilities: ["admin", "owner"],
});
const router = createBrowserRouter([
  {
    path: "/admin/news/:id",
    element: (
      <AdminShell session={session} title="Article editor">
        <main id="main" className="page catalog-page">
          <h1>Article editor</h1>
          <ArticleEditor />
        </main>
      </AdminShell>
    ),
  },
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
