// Production roots load the token layer first: it declares the cascade
// layer order and the colour, spacing and z-index tokens. Every root also
// renders the site chrome, which carries the base .icon size.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
// Synthetic responses only; no enrollment or private account is contacted.
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import Login from "../../../app/routes/login";
import PortalPage from "../../../app/routes/portal";
import { IdentityFrame } from "../../../app/identity/frame";
import CustomerShell from "../../../app/experience/customer-shell";
import AdminShell from "../../../app/admin/shell";
import Surface from "../../../app/experience/surface";
import "../../../app/experience/experience.css";
import enrollment from "./enrollment.json";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/admin/admin.css";

const params = new URLSearchParams(location.search);
const portal =
  params.get("portal") === "admin"
    ? "admin"
    : params.get("portal") === "booster"
      ? "booster"
      : "customer";
const stage = params.get("stage") ?? "setup";
const account = location.pathname.includes("account");
const sample = enrollment[params.get("long") ? "long" : portal];
document.body.dataset.portal = portal;
document.body.classList.toggle("admin-app", portal === "admin");
document.body.classList.toggle("storefront-app", portal !== "admin");
let verified = false;
window.mfaRequests = [];
window.fetch = async (input, init) => {
  const path =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  window.mfaRequests.push({ path, method: init?.method ?? "GET" });
  if (!path.startsWith(`/api/v1/auth/portals/${portal}/`))
    throw new Error("Unexpected synthetic request");
  if (path.endsWith("/session")) {
    if (verified && stage === "refresh-error")
      return Response.json({ code: "internal_error" }, { status: 503 });
    return Response.json({
      portal,
      user: {
        id: "synthetic-user",
        portal,
        email: sample.account,
        display_name: "Synthetic user",
        role: portal === "admin" ? "owner" : portal,
        staff_alias: "Support",
        suspended: false,
        mfa_enabled: verified || stage === "replacement",
        notify_updates: true,
      },
      csrf_token: "a".repeat(64),
      google_enabled: true,
      google_linked: true,
      mfa_required: !account && !verified,
      capabilities:
        portal === "customer"
          ? ["account", "self"]
          : [portal, "self", ...(portal === "admin" ? ["owner"] : [])],
      terms_version: "test",
      terms_url: "/terms",
    });
  }
  if (path.endsWith("/mfa/enroll"))
    return Response.json(sample, { headers: { "Cache-Control": "no-store" } });
  if (path.endsWith("/mfa/verify") || path.endsWith("/mfa/recovery-codes")) {
    if (stage === "error")
      return Response.json({ code: "invalid_verification" }, { status: 400 });
    if (stage === "busy")
      await new Promise<void>((resolve) => {
        window.finishMFAVerification = resolve;
      });
    verified = true;
    return Response.json({
      recovery_codes: Array.from(
        { length: 10 },
        (_, i) => `ABCD2345EFGH6789JKLM23NP${String(i).padStart(2, "0")}`,
      ),
    });
  }
  throw new Error("Unexpected synthetic route");
};
const router = createBrowserRouter([
  {
    path: "*",
    element: (
      <IdentityFrame value={portal === "admin" ? AdminShell : CustomerShell}>
        {account ? (
          <PortalPage />
        ) : portal !== "admin" ? (
          // As the customer and booster workspace routes wrap their sign-in.
          <Surface kind="workspace">
            <Login />
          </Surface>
        ) : (
          <Login />
        )}
      </IdentityFrame>
    ),
  },
]);
const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
createRoot(root).render(<RouterProvider router={router} />);
