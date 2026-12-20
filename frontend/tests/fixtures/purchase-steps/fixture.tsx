// Test-only: the purchase steppers as the configurator and checkout show
// them, in English or Arabic (?lang=ar). No network calls or account data.
// Production roots load the token layer first: it declares the layer order.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/i18n/locale-scripts.css";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { I18nProvider } from "../../../app/i18n/provider";
import arOrders from "../../../app/i18n/locales/ar/orders.json";
import {
  BoostRequestSteps,
  PurchaseSteps,
} from "../../../app/orders/purchase-steps";

const arabic = new URLSearchParams(location.search).get("lang") === "ar";
if (arabic) {
  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";
}
const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <main className="page">
        <section aria-label="Configurator">
          <BoostRequestSteps current="Goal" />
        </section>
        <section aria-label="Checkout">
          <PurchaseSteps
            current="review"
            back={{ choose: { to: "/choose" }, details: { to: "/details" } }}
          />
        </section>
      </main>
    ),
  },
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(
  arabic ? (
    <I18nProvider locale="ar" resources={{ ar: { orders: arOrders } }}>
      <RouterProvider router={router} />
    </I18nProvider>
  ) : (
    <RouterProvider router={router} />
  ),
);
