// Mirror root.tsx: the token layer loads first and declares the cascade
// layer order that every other stylesheet relies on (DESIGN.md §13).
import "../../../app/ui/tokens.css";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import SellerOffers from "../../../app/resale/offers";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
// The root layout's SiteFooter brings the shared icon and chrome rules.
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/workspace.css";

document.body.dataset.portal = "admin";
const root = document.getElementById("root");
if (!root) throw new Error("Missing isolated review root");
createRoot(root).render(
  <BrowserRouter>
    <main
      className="catalog-page"
      style={{ maxWidth: 960, margin: "auto", padding: "1rem" }}
    >
      <h1>Account submission · Sale agreement</h1>
      <p>Isolated review · synthetic data · no real offers or payments</p>
      <SellerOffers
        id="synthetic-submission"
        version={2}
        state="approved_pending_terms"
        admin
        view="agreement"
        changed={() => {}}
      />
    </main>
  </BrowserRouter>,
);
