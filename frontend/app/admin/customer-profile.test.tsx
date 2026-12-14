import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createFormatters } from "../i18n/format";
import en from "../i18n/locales/en/admin.json";
import ar from "../i18n/locales/ar/admin.json";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import CustomerProfile from "./customer-profile";

const id = "6f1c2a52-8d0e-4c7b-9a51-3f1e2d4c5b6a";
const at = "2026-12-01T10:00:00Z";
const entry = (kind: string, amount: string, cash: string) => ({
  id: crypto.randomUUID(),
  kind,
  amount_minor: amount,
  cash_delta: amount,
  promo_delta: "0",
  held_delta: "0",
  created_at: at,
  balance_after: { cash_minor: cash, promo_minor: "500", held_minor: "0" },
  source: { kind: "wallet", id: "w", title: "Wallet", href: "" },
  description: "Recorded wallet movement.",
});
// Ledger: a 50.00 top-up, then a 12.34 purchase leaves 37.66 cash.
const ledger = [
  entry("purchase", "-1234", "3766"),
  entry("topup", "5000", "5000"),
];
const responses: Record<string, unknown> = {
  [`/admin/customers/${id}`]: {
    id,
    portal: "customer",
    email: "buyer@example.test",
    display_name: "Sample Buyer",
    role: "customer",
    staff_alias: "",
    suspended: true,
    mfa_enabled: false,
    notify_updates: true,
    email_verified: true,
    deleted: false,
    created_at: at,
    sign_in_methods: ["email", "google"],
  },
  [`/admin/users/${id}/sessions`]: {
    sessions: [
      {
        id: "s1",
        portal: "customer",
        created_at: at,
        last_seen_at: at,
        expires_at: at,
        current: false,
      },
    ],
  },
  [`/admin/finance/wallets/${id}`]: {
    person: {
      id,
      portal: "customer",
      display_name: "Sample Buyer",
      email: "buyer@example.test",
    },
    balance: {
      available_minor: "3766",
      held_minor: "0",
      promo_available_minor: "500",
      frozen: false,
    },
    grants: [],
    activity: { entries: ledger, next: "" },
    withdrawals: [],
  },
  [`/admin/finance/wallets/${id}/activity`]: { entries: ledger, next: "" },
  [`/admin/orders?customer=${id}`]: {
    orders: [
      {
        id: "a1b2c3d4-0000-4000-8000-000000000001",
        version: 1,
        kind: "shop",
        state: "completed",
        slug: "mobile-legends",
        service: "",
        package: "",
        variant: "",
        title: "86 Diamonds",
        game_name: "Mobile Legends",
        created_at: at,
        updated_at: at,
        accepted_price: { currency: "USD", amount_minor: "1234" },
      },
    ],
    next: "cursor",
  },
  [`/admin/conversations?customer=${id}`]: {
    conversations: [
      {
        id: "c1",
        booster_shared: false,
        kind: "presales",
        order_id: "",
        linked_order_id: "",
        subject: "Question about ranks",
        slug: "",
        state: "waiting",
        version: 1,
        sequence: 2,
        unread: 0,
        updated_at: at,
        created_at: at,
      },
    ],
    next: "",
  },
  [`/admin/submissions?customer=${id}`]: { items: [], next: "" },
};
const nativeShowModal = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
});
afterAll(() => {
  if (nativeShowModal)
    Object.defineProperty(
      HTMLDialogElement.prototype,
      "showModal",
      nativeShowModal,
    );
});
afterEach(() => vi.unstubAllGlobals());
function section(name: string): HTMLElement {
  const found = screen
    .getByRole("heading", { level: 2, name })
    .closest("section");
  if (!found) throw new Error(`no section for ${name}`);
  return found;
}
const href = (input: RequestInfo | URL) =>
  input instanceof Request ? input.url : input.toString();

function show(
  locale: "en" | "ar",
  catalog: typeof en,
  customer = id,
  search = "",
) {
  const fetcher = vi.fn((input: RequestInfo | URL) => {
    const url = new URL(href(input), "http://local.test");
    const path = url.pathname.replace(/^\/api\/v1/, "");
    const key = [...url.searchParams.keys()].includes("customer")
      ? `${path}?customer=${url.searchParams.get("customer") ?? ""}`
      : path;
    const body = new Map(Object.entries(responses)).get(key);
    return Promise.resolve(
      body
        ? Response.json(body)
        : Response.json({ code: "not_found" }, { status: 404 }),
    );
  });
  vi.stubGlobal("fetch", fetcher);
  render(
    <I18nProvider locale={locale} resources={{ [locale]: { admin: catalog } }}>
      <MemoryRouter initialEntries={[`/admin/customers/${customer}${search}`]}>
        <Routes>
          <Route
            path="/admin/customers/:id"
            element={
              <PageTitleProvider>
                <PageHeader title="Customer profile" />
                <CustomerProfile />
              </PageTitleProvider>
            }
          />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  );
  return fetcher;
}

it("shows one customer's account, wallet from the ledger, orders and conversations", async () => {
  const fetcher = show("en", en);
  const money = createFormatters("en").formatMoney;
  // Card #573: the identity row names the customer (h2 under the page h1).
  expect(
    await screen.findByRole("heading", { level: 2, name: "Sample Buyer" }),
  ).toBeVisible();
  const account = section("Account");
  const facts = account.querySelector(".staff-facts") as HTMLElement;
  expect(facts).toHaveTextContent("Email code · Google");
  for (const pill of screen.getAllByText("Suspended"))
    expect(pill.closest("[data-tone]")).toHaveAttribute("data-tone", "problem");
  // The signed-in session count comes from the sessions read.
  await waitFor(() => {
    expect(
      within(facts).getByText("Signed-in sessions").nextElementSibling,
    ).toHaveTextContent(/^1$/);
  });
  const orders = section("Orders");
  // As the orders list, the link is the reference; the product is its column.
  expect(
    await within(orders).findByRole("link", { name: "Order a1b2c3d4" }),
  ).toHaveAttribute(
    "href",
    "/admin/orders/a1b2c3d4-0000-4000-8000-000000000001",
  );
  expect(within(orders).getByText("86 Diamonds")).toBeVisible();
  expect(within(orders).getByText(money("1234", "USD"))).toBeVisible();
  // The AdmCustomer board draws finished work neutral (designer round 1).
  expect(
    // Only the admin catalog is loaded here, so the state word is the key's.
    within(orders)
      .getByText(/^completed$/i)
      .closest("[data-tone]"),
  ).toHaveAttribute("data-tone", "closed");
  // The full, paginated list is one link away.
  expect(
    within(orders).getByRole("link", { name: "All orders from this customer" }),
  ).toHaveAttribute("href", `/admin/orders?customer=${id}`);
  const threads = section("Conversations");
  expect(
    await within(threads).findByRole("link", { name: "Question about ranks" }),
  ).toHaveAttribute("href", "/admin/support/c1");
  const tabs = screen.getByRole("navigation", { name: "Profile sections" });
  expect(within(tabs).getByRole("link", { name: "Account" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    within(tabs).getByRole("link", { name: "Conversations" }),
  ).toHaveAttribute("href", `/admin/customers/${id}?section=conversations`);
  // The wallet is its own tab: the figures are the inspected balance, which
  // the ledger ends on.
  fireEvent.click(within(tabs).getByRole("link", { name: "Wallet" }));
  await screen.findByText("Available cash");
  expect(within(tabs).getByRole("link", { name: "Wallet" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const kpis = document.querySelector(".staff-kpis")?.textContent;
  expect(kpis).toContain(money("3766", "USD"));
  expect(kpis).toContain(money("500", "USD"));
  // Not frozen: no Finance-review warning.
  expect(
    screen.queryByText("Spending and withdrawals paused for Finance review."),
  ).toBeNull();
  // No submissions: the offered tab says so (card #573 empty state).
  fireEvent.click(
    within(tabs).getByRole("link", { name: "Accounts offered for sale" }),
  );
  expect(
    await screen.findByRole("heading", { name: "No accounts offered" }),
  ).toBeVisible();
  const paths = fetcher.mock.calls.map((call) => href(call[0]));
  expect(paths.every((path) => !path.includes("/grants"))).toBe(true);
});

it("manages the customer's access in place from the account card (card #573)", async () => {
  show("en", en);
  const account = await screen.findByRole("region", { name: "Account" });
  const manage = within(account).getByRole("link", {
    name: "Manage access and sessions",
  });
  expect(manage).toHaveAttribute("href", `/admin/customers/${id}?access=${id}`);
  fireEvent.click(manage);
  const dialog = await screen.findByRole("dialog", { name: "Manage access" });
  expect(dialog).toHaveTextContent(`Sample Buyer · ${id}`);
  // The sessions list is read when the dialog opens.
  expect(await within(dialog).findByText(/^Signed in /)).toBeVisible();
  // A suspended customer is offered Restore, not Suspend.
  expect(
    within(dialog).getByRole("button", { name: "Restore account" }),
  ).toBeVisible();
  expect(
    within(dialog).queryByRole("button", { name: "Suspend account" }),
  ).toBeNull();
});

it("renders the profile in Arabic with Arabic labels and formatted money", async () => {
  show("ar", ar, id, "?section=wallet");
  const tabs = await screen.findByRole("navigation", {
    name: ar.customerProfile.sections,
  });
  expect(
    within(tabs).getByRole("link", { name: ar.customerProfile.account }),
  ).toBeVisible();
  expect(
    within(tabs).getByRole("link", { name: ar.customerProfile.wallet }),
  ).toHaveAttribute("aria-current", "page");
  await screen.findByText(ar.customerProfile.availableCash);
  expect(document.querySelector(".staff-kpis")?.textContent).toContain(
    createFormatters("ar").formatMoney("3766", "USD"),
  );
  expect(screen.getAllByText(ar.customerProfile.suspended)[0]).toBeVisible();
});

it("shows only the not-found notice for an id that is not a customer", async () => {
  show("en", en, "not-a-customer");
  await screen.findByRole("alert");
  await waitFor(() => {
    expect(screen.queryByText(/Loading customer/)).toBeNull();
  });
  for (const name of ["Account", "Wallet", "Orders", "Conversations"])
    expect(screen.queryByRole("heading", { level: 2, name })).toBeNull();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
});
