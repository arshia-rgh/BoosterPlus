// Production roots load the token layer first: it declares the cascade
// layer order and the colour, spacing and z-index tokens. The site chrome
// they all render carries the base .icon size.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
// Isolated authoring preview. No production routes, accounts, payments or API mutations.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  createBrowserRouter,
  RouterProvider,
  Link,
  useSearchParams,
} from "react-router";
import prepared from "./configuration.json";
import currentPrepared from "./configuration167.json";
import { configurationSchema, type Release } from "../../../app/catalog/model";
import DynamicForm from "../../../app/catalog/dynamic-form";
import ConfigurationImport from "../../../app/catalog/configuration-import";
import { BoostingPage } from "../../../app/catalog/public";
import "../../../app/styles.css";
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
import "../../../app/experience/experience.css";
import "../../../app/catalog/admin-workspace.css";
import "../../../app/catalog/service-tiles.css";
import "../../../app/catalog/game-shell.css";
const configuration = configurationSchema.parse(prepared.configuration);
const currentConfiguration = configurationSchema.parse(
  currentPrepared.configuration,
);
const release: Release = {
  id: "00000000-0000-4000-8000-000000000145",
  game_id: "00000000-0000-4000-8000-000000000146",
  slug: "mobile-legends",
  version: 1,
  paused: false,
  created_at: "2026-10-13T00:00:00Z",
  configuration,
};
function Review() {
  const [current, setCurrent] = useState(configuration),
    [dirty, setDirty] = useState(false);
  const [query] = useSearchParams();
  const selected =
    query.get("catalog") === "167" ? currentConfiguration : configuration;
  const section = query.get("section") || "form";
  const service = selected.services[0];
  if (!service) throw new Error("Missing synthetic service");
  return (
    <div className="experience">
      <main id="main" className="page catalog-page">
        <h1>MLBB catalog review</h1>
        <p>Isolated preview · no live orders or payments</p>
        <nav className="admin-view-nav" aria-label="Review examples">
          <Link to="/?section=form">Custom boost</Link>
          <Link to="/?section=packages">Fixed packages</Link>
          <Link to="/?section=import">Admin configuration</Link>
        </nav>
        {section === "form" && (
          <DynamicForm
            config={selected}
            service={service}
            releaseID={release.id}
            slug={release.slug}
            previewPath="/fixture/validate-preview"
          />
        )}
        {section === "packages" && <BoostingPage />}
        {section === "import" && (
          <section className="catalog-editor">
            <h2>Admin draft</h2>
            <h3>Game and rank references</h3>
            <ConfigurationImport
              current={current}
              slug="mobile-legends"
              revision={243}
              dirty={dirty}
              change={(next) => {
                setCurrent(next);
                setDirty(true);
              }}
            />
            <button
              type="button"
              disabled={!dirty}
              onClick={() => {
                setCurrent(configuration);
                setDirty(false);
              }}
            >
              Discard unsaved edits
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
// BoostingPage reads the release from its route (card #560).
const router = createBrowserRouter([
  { path: "*", loader: () => release, element: <Review /> },
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
