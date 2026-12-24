// Mirror root.tsx: the token layer loads first and declares the cascade
// layer order that every other stylesheet relies on (DESIGN.md §13).
import "../../../app/ui/tokens.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import {
  ProposeAgreement,
  StaffAgreement,
} from "../../../app/submissions/admin-agreement";
import { offersSchema } from "../../../app/resale/model";
import { useResource } from "../../../app/orders/resource";
import "../../../app/submissions/admin-record.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
// The root layout's SiteFooter brings the shared icon and chrome rules.
import "../../../app/ui/site-chrome.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/workspace.css";

document.body.dataset.portal = "admin";
document.body.className = "admin-body";
/** The proposal form, then the agreement card it becomes (admin-record.tsx). */
function Agreement() {
  const [sent, setSent] = useState(false);
  const offers = useResource(
    "/admin/submissions/synthetic-submission/offers",
    offersSchema,
  );
  const current = offers.data?.offers[0];
  return (
    <section className="ui-card submission-agreement">
      {sent && current ? (
        <StaffAgreement
          offer={current}
          earlier={[]}
          owner
          withdrawn={() => {}}
        />
      ) : (
        <ProposeAgreement
          id="synthetic-submission"
          version={2}
          sent={() => {
            setSent(true);
            offers.reload();
          }}
        />
      )}
    </section>
  );
}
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
      <Agreement />
    </main>
  </BrowserRouter>,
);
