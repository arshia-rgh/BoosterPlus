// Production roots load the token layer first: it declares the cascade
// layer order and the colour, spacing and z-index tokens. Every root also
// renders the site chrome, which carries the base .icon size.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  Link,
  Outlet,
  RouterProvider,
} from "react-router";
import AdminShell from "../../../app/admin/shell";
import { ArticleEditor } from "../../../app/news/editor";
import { PageHeader, PageTitleProvider } from "../../../app/ui/page-header";
import { RouteFocus } from "../../../app/ui/route-focus";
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
// As in the app: the root layout's RouteFocus, and the Identity frame's
// PageTitleProvider around the page header, so a record's title is the
// page's single h1 (round 12, L4).
const router = createBrowserRouter([
  {
    element: (
      <>
        <RouteFocus />
        <Outlet />
      </>
    ),
    children: [
      {
        path: "/admin/news",
        element: (
          <AdminShell session={session} title="News">
            <main id="main" className="page catalog-page">
              <PageTitleProvider>
                <PageHeader title="News" />
                <Link to="/admin/news/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb">
                  Open the article
                </Link>
              </PageTitleProvider>
            </main>
          </AdminShell>
        ),
      },
      {
        path: "/admin/news/:id",
        element: (
          <AdminShell session={session} title="Article editor">
            <main id="main" className="page catalog-page">
              <PageTitleProvider>
                {/* The real route's Identity frame renders the page header,
                    which carries the admin's small-screen editing note. */}
                <PageHeader title="Article editor" afterSlot />
                <ArticleEditor />
              </PageTitleProvider>
            </main>
          </AdminShell>
        ),
      },
    ],
  },
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
