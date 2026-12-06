// Synthetic card #145 review: the coupon editor refusing coupons above the
// staff discount limits. Every API call stays in this in-memory fixture.
// ?role=owner switches to the owner; ?lang=ar (any supported locale) translates.
import "../../../app/ui/tokens.css";
import "../../../app/ui/base.css";
import "../../../app/ui/controls.css";
import "../../../app/ui/site-chrome.css";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import AdminShell from "../../../app/admin/shell";
import { PageHeader } from "../../../app/ui/page-header";
import { AuthorizedIdentity } from "../../../app/identity/frame";
import type { Session } from "../../../app/identity/api";
import Coupons from "../../../app/catalog/coupons";
import { I18nProvider } from "../../../app/i18n/provider";
import { loadResources } from "../../../app/i18n/runtime";
import {
  SUPPORTED_LOCALES,
  localeDirection,
  type Locale,
} from "../../../app/i18n/locale";
import "../../../app/styles.css";
import "../../../app/ui/design-system.css";
import "../../../app/ui/champagne.css";
import "../../../app/ui/workspace.css";
import "../../../app/admin/admin.css";

const params = new URLSearchParams(location.search);
const owner = params.get("role") === "owner";
const requested = params.get("lang") ?? "en";
const locale = (
  SUPPORTED_LOCALES.includes(requested as Locale) ? requested : "en"
) as Locale;
document.documentElement.lang = locale;
document.documentElement.dir = localeDirection(locale);
document.body.dataset.portal = "admin";
const session = {
  portal: "admin",
  user: {
    id: "synthetic-staff",
    portal: "admin",
    email: "staff@example.invalid",
    display_name: "Sara",
    role: owner ? "owner" : "administrator",
    staff_alias: "Sara",
    suspended: false,
    mfa_enabled: true,
    notify_updates: false,
  },
  csrf_token: "x".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: owner ? ["admin", "owner"] : ["admin"],
  terms_version: "fixture",
  terms_url: "/terms",
} as Session;

// The same rule as the server (catalog.couponLimitIssues), with its exact
// English wire messages; the page localizes them at display.
function limitIssue(definition: Record<string, unknown>) {
  const maximum = owner ? 90 : 50;
  const value = Number(definition.value);
  const minimum = Number(definition.minimum_subtotal);
  const share =
    definition.kind === "percentage"
      ? value
      : minimum > 0
        ? (value * 100) / minimum
        : Infinity;
  if (!definition.enabled || share <= maximum) return null;
  if (definition.kind === "fixed")
    return `A fixed coupon can be at most ${String(maximum)}% of the minimum subtotal. Raise the minimum subtotal or lower the amount.`;
  return owner
    ? `Discounts above ${String(maximum)}% are not allowed. Enter ${String(maximum)} or less.`
    : `Discounts above ${String(maximum)}% need the owner. Enter ${String(maximum)} or less.`;
}

const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
    location.href,
  );
  if (!url.pathname.startsWith("/api/v1/")) return originalFetch(input, init);
  const send = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  await new Promise((resolve) => setTimeout(resolve, 120));
  const path = url.pathname.slice("/api/v1".length);
  if (path.endsWith("/session")) return send(session);
  if ((init?.method ?? "GET") === "GET") return send({ coupons: [], next: "" });
  if (path.startsWith("/admin/catalog/coupons")) {
    const body = JSON.parse(
      typeof init?.body === "string" ? init.body : "{}",
    ) as {
      definition: Record<string, unknown>;
    };
    const message = limitIssue(body.definition);
    if (message)
      return send(
        {
          code: "invalid",
          message: "Invalid request.",
          issues: [{ path: "value", message }],
        },
        422,
      );
    return send(
      {
        id: "00000000-0000-4000-8000-000000000145",
        version: 1,
        definition: body.definition,
      },
      path === "/admin/catalog/coupons" ? 201 : 200,
    );
  }
  return send({}, 404);
};

const root = document.getElementById("root");
if (!root) throw new Error("Missing fixture root");
const resources = await loadResources(locale, [
  "admin",
  "catalog",
  "catalogAdmin",
  "identity",
  "metadata",
  "server",
  "server-extra",
  "ui",
]);
createRoot(root).render(
  <I18nProvider locale={locale} resources={resources}>
    <RouterProvider
      router={createBrowserRouter([
        {
          path: "*",
          element: (
            <AuthorizedIdentity value={{ session, refresh: async () => {} }}>
              <AdminShell session={session} title="Coupons">
                <main
                  id="main"
                  className="page identity-page"
                  data-portal="admin"
                >
                  <PageHeader title="Coupons" eyebrow="Admin workspace" />
                  <Coupons />
                </main>
              </AdminShell>
            </AuthorizedIdentity>
          ),
        },
      ])}
    />
  </I18nProvider>,
);
