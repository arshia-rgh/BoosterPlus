import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Card #981: a package page whose first order answer gets lost. The test
// answers every API request itself; nothing reaches a live service.
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { PackagePage } from "../../../app/catalog/public";
import { configurationSchema, type Release } from "../../../app/catalog/model";
import catalog from "../mlbb-catalog/configuration167.json";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";

const release: Release = {
  id: "synthetic-release",
  game_id: "synthetic-game",
  slug: "mobile-legends",
  version: 1,
  paused: false,
  created_at: "2026-10-21T00:00:00Z",
  configuration: configurationSchema.parse(catalog.configuration),
};
const router = createBrowserRouter([
  {
    path: "/games/:slug/packages/:pack",
    loader: () => release,
    element: <PackagePage />,
  },
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
