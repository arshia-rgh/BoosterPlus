import type { ComponentType } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import Content from "./content-admin";
import Customers from "./customers-admin";
import Discounts from "./discounts-admin";
import Finance from "./finance-admin";
import News from "./news-admin";
import ArticleEditor from "./news-editor-admin";
import Notifications from "./notifications";
import StaffNotifications from "./notifications-admin";
import ProNotifications from "./notifications-booster";
import Order from "./order";
import Reports from "./reports-admin";
import Shop from "./shop-admin";
import ShopOrders from "./shop-orders-admin";
import Suppliers from "./suppliers-admin";
import Inbox from "./support";
import Support from "./support-admin";
import Team from "./team-admin";

const pages: [string, ComponentType, string][] = [
  [
    "/admin/content",
    Content,
    "Drafts stay private. Legal and retention policies need the owner, and publishing needs a recent authenticator or email check.",
  ],
  [
    "/admin/customers",
    Customers,
    "Find customer wallets, orders and support history.",
  ],
  [
    "/admin/team/boosters",
    Team,
    "Find booster work, earnings agreements and separate wallets.",
  ],
  [
    "/admin/team/staff",
    Team,
    "Manage staff authority and account security. Staff access identities do not have wallets.",
  ],
  [
    "/admin/finance",
    Finance,
    "Review received funds, payment exceptions and checkout policy. Order prices and crypto receipts remain separate.",
  ],
  [
    "/admin/reports",
    Reports,
    "Preview and download up to 100 records per page.",
  ],
  [
    "/admin/news",
    News,
    "Create game updates, patch notes and guides. Drafts stay private until you publish.",
  ],
  ["/admin/discounts", Discounts, "Automatic offers and seller requests."],
  ["/admin/support", Support, "Customer, seller and order conversations."],
  [
    "/admin/shop",
    Shop,
    "Manage supplier deliveries and your own staff-delivered products. Drafts stay private until approved for publication.",
  ],
  [
    "/admin/shop/orders",
    ShopOrders,
    "Delivery starts after verified payment. Staff claim manual products; supplier products update automatically.",
  ],
  [
    "/admin/shop/suppliers",
    Suppliers,
    "Browse supplier offers and manage individual exceptions below.",
  ],
];
const staff = {
  id: "staff",
  portal: "admin",
  email: "private@example.test",
  display_name: "Private Person",
  role: "administrator",
  staff_alias: "Staff",
  suspended: false,
  mfa_enabled: true,
  notify_updates: true,
};
function answer(
  user: typeof staff | null,
  mfa_required = false,
  capabilities = ["self", "account"],
) {
  const fetcher = vi.fn<(url: string) => Promise<Response>>(() =>
    Promise.resolve(
      Response.json({
        portal: "admin",
        user,
        csrf_token: "a".repeat(64),
        google_enabled: false,
        google_linked: false,
        mfa_required,
        capabilities,
        terms_version: "test",
        terms_url: "/terms",
      }),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
const at = (path: string, Page: ComponentType) => (
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/admin/login" element={<p>Sign-in page</p>} />
      <Route path="*" element={<Page />} />
    </Routes>
  </MemoryRouter>
);
const heading = (root: ParentNode) => root.querySelector(".page-heading");
/** Every one of these pages keeps its own content in a `.staff-page`. */
const content = (root: ParentNode) => root.querySelector(".staff-page");
/** Only the session was asked for: none of the page's own data. */
const onlySession = (fetcher: ReturnType<typeof answer>) => {
  for (const [url] of fetcher.mock.calls) expect(url).toMatch(/\/session$/);
};
afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(pages)(
  "the line under the title on %s (#939)",
  (path, Page, line) => {
    it("is in the server's first answer, before anyone is known", () => {
      const fetcher = answer(staff);
      const server = document.createElement("div");
      server.innerHTML = renderToString(at(path, Page));
      const title = server.querySelector("h1")?.textContent ?? "";
      expect(title).not.toBe("");
      // The title and the fixed line are the whole header: no action, no data.
      expect(heading(server)?.textContent).toBe(title + line);
      expect(server.querySelectorAll(".staff-lead")).toHaveLength(1);
      expect(content(server)).toBeNull();
      expect(fetcher).not.toHaveBeenCalled();
    });

    it.each([
      ["a signed-out person", null, false],
      ["staff who owe the authenticator step", staff, true],
    ])("shows %s nothing else on the way to sign-in", async (_, user, mfa) => {
      const fetcher = answer(user, mfa);
      const { container } = render(at(path, Page));
      const title = screen.getByRole("heading", { level: 1 }).textContent;
      expect(heading(container)?.textContent).toBe(title + line);
      expect(content(container)).toBeNull();
      await screen.findByText("Sign-in page");
      expect(container.querySelector(".staff-lead")).toBeNull();
      onlySession(fetcher);
    });

    it("goes for staff without access, who get only the refusal", async () => {
      const fetcher = answer(staff);
      const { container } = render(at(path, Page));
      await screen.findByText("You do not have access to this portal.");
      expect(heading(container)?.textContent).toBe(
        screen.getByRole("heading", { level: 1 }).textContent,
      );
      expect(content(container)).toBeNull();
      onlySession(fetcher);
    });
  },
);

it("stays the only line once the page opens", async () => {
  answer(staff, false, ["self", "account", "admin"]);
  const { container } = render(at("/admin/reports", Reports));
  await waitFor(() => {
    expect(content(container)).not.toBeNull();
  });
  expect(container.querySelectorAll(".staff-lead")).toHaveLength(1);
  expect(heading(container)).toHaveTextContent(/Preview and download/);
});

it("goes when the session can't be read", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  const { container } = render(at("/admin/reports", Reports));
  await screen.findByRole("alert");
  expect(container.querySelector(".staff-lead")).toBeNull();
  expect(content(container)).toBeNull();
});

it.each([
  ["portal_filter=booster", "Find booster work"],
  ["role=owner", "Manage staff authority"],
  ["portal_filter=<b>x</b>", "Find customer wallets"],
])("names the list that an old customer link opens: %s", (query, line) => {
  const server = document.createElement("div");
  server.innerHTML = renderToString(at(`/admin/customers?${query}`, Customers));
  expect(server.querySelector(".staff-lead")).toHaveTextContent(line);
});

it.each([
  ["/admin/news/article", ArticleEditor],
  ["/admin/notifications", StaffNotifications],
  ["/booster/notifications", ProNotifications],
  ["/notifications", Notifications],
  ["/orders/order", Order],
  ["/support", Inbox],
])("keeps a line that shows data waiting: %s", (path, Page) => {
  const server = document.createElement("div");
  server.innerHTML = renderToString(at(path, Page));
  expect(server.querySelector(".page-heading-after")).toBeEmptyDOMElement();
});
