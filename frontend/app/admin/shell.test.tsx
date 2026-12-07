import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import AdminShell, { isEditorPath } from "./shell";
import { sessionSchema } from "../identity/api";
import { PageHeader } from "../ui/page-header";
import { EditorLock } from "../ui/editor-lock";
import { RecordReturn } from "../ui/record-return";

const base = {
  user: {
    id: "synthetic",
    portal: "admin",
    email: "staff@example.test",
    display_name: "Test staff",
    staff_alias: "Guide",
    role: "administrator",
    suspended: false,
    mfa_enabled: true,
    notify_updates: true,
  },
  portal: "admin",
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["admin"],
  terms_version: "test",
  terms_url: "/terms",
};
for (const [label, overrides] of [
  ["pending MFA", { mfa_required: true }],
  ["customer", { capabilities: ["account"] }],
] as const) {
  it(`conceals staff navigation for ${label}`, () => {
    render(
      <MemoryRouter>
        <AdminShell
          session={sessionSchema.parse({ ...base, ...overrides })}
          title="Administration"
        >
          <main>Sign in</main>
        </AdminShell>
      </MemoryRouter>,
    );
    expect(
      screen.queryByRole("navigation", { name: "Staff navigation" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("Sign in");
    expect(
      screen.queryByRole("region", { name: "Staff sign-in guide" }),
    ).not.toBeInTheDocument();
  });
}
it("shows authorized modules and highlights the order detail's parent", () => {
  render(
    <MemoryRouter initialEntries={["/admin/orders/synthetic"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Manage order">
        <main>Order detail</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const nav = screen.getByRole("navigation", { name: "Staff navigation" });
  expect(nav.querySelector('[href="/admin/orders"]')).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  expect(
    screen.getByRole("button", { name: "Account menu, Guide" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("searchbox", { name: "Find a module" }),
  ).toBeInTheDocument();
  const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(crumbs.querySelector("ol")).toHaveTextContent(
    /Admin.*Orders.*Manage order/,
  );
  expect(crumbs.querySelector('[aria-current="page"]')).toHaveTextContent(
    "Manage order",
  );
});

it("groups modules as Work, People, Money, Catalog & shop, Content and System, with only the current group open (R-082)", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const headings = [
    ...container.querySelectorAll<HTMLButtonElement>(".admin-rail-heading"),
  ];
  expect(headings.map((node) => node.textContent)).toEqual([
    "Work",
    "People",
    "Money",
    "Catalog & shop",
    "Content",
    "System",
  ]);
  // Only the current group (Work, for the overview) is open.
  expect(headings.map((node) => node.getAttribute("aria-expanded"))).toEqual([
    "true",
    "false",
    "false",
    "false",
    "false",
    "false",
  ]);
  // A closed group opens on its header, and stays open.
  const money = screen.getByRole("button", { name: "Money" });
  fireEvent.click(money);
  expect(money).toHaveAttribute("aria-expanded", "true");
  expect(
    document.getElementById(money.getAttribute("aria-controls") ?? ""),
  ).toContainElement(
    container.querySelector<HTMLElement>('[href="/admin/finance"]'),
  );
  // The collapse toggle is one icon button in the header.
  expect(
    screen.getByRole("button", { name: "Collapse sidebar" }).closest("header"),
  ).not.toBeNull();
  const nav = screen.getByRole("navigation", { name: "Staff navigation" });
  // Each module has its own icon.
  const icons = [...nav.querySelectorAll(".admin-rail-link use")].map((use) =>
    use.getAttribute("href"),
  );
  expect(new Set(icons).size).toBe(icons.length);
  // Owner-only modules are hidden, not disabled.
  expect(nav.querySelector('[href="/admin/privacy"]')).toBeNull();
  expect(nav.querySelector('[href="/admin/shop/orders"]')).not.toBeNull();
  expect(nav.querySelector('[href="/admin/shop/suppliers"]')).not.toBeNull();
  expect(
    nav.querySelector('[href="/admin"][aria-current="page"]'),
  ).not.toBeNull();
  expect(container.querySelector("[data-density]")).toHaveAttribute(
    "data-density",
    "compact",
  );
});

it("shows owner-only modules to the owner", () => {
  render(
    <MemoryRouter initialEntries={["/admin/privacy"]}>
      <AdminShell
        session={sessionSchema.parse({
          ...base,
          user: { ...base.user, role: "owner" },
          capabilities: ["admin", "owner"],
        })}
        title="Privacy requests"
      >
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  expect(
    screen
      .getByRole("navigation", { name: "Staff navigation" })
      .querySelector('[href="/admin/privacy"]'),
  ).toHaveAttribute("aria-current", "page");
});

it("finds staff modules without revealing owner-only privacy tools", () => {
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const search = screen.getByRole("searchbox", { name: "Find a module" });
  fireEvent.change(search, { target: { value: "finance" } });
  const results = screen.getByRole("list", { name: "Matching modules" });
  expect(
    within(results).getByRole("link", { name: /Finance/ }),
  ).toHaveAttribute("href", "/admin/finance");
  expect(
    within(results).queryByRole("link", { name: /Catalog editor/ }),
  ).not.toBeInTheDocument();
  fireEvent.keyDown(search, { key: "ArrowDown" });
  expect(within(results).getAllByRole("link")[0]).toHaveFocus();
  fireEvent.change(search, { target: { value: "privacy" } });
  expect(screen.getByText(/No matching module\. Clear/)).toBeInTheDocument();
  fireEvent.keyDown(search, { key: "Escape" });
  expect(search).toHaveValue("");
});

it("focuses the module search with Ctrl+K or ⌘K", () => {
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const search = screen.getByRole("searchbox", { name: "Find a module" });
  fireEvent.keyDown(document, { key: "k", ctrlKey: true });
  expect(search).toHaveFocus();
  search.blur();
  fireEvent.keyDown(document, { key: "K", metaKey: true });
  expect(search).toHaveFocus();
});

it("collapses the sidebar to icons and remembers the choice", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/admin/catalog"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Catalog editor">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const shell = container.querySelector(".admin-shell");
  const toggle = screen.getByRole("button", { name: "Collapse sidebar" });
  expect(toggle).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(shell).toHaveAttribute("data-collapsed", "true");
  expect(window.localStorage.getItem("playora.admin.sidebar")).toBe(
    "collapsed",
  );
  // Labels stay as accessible names when only icons show.
  expect(screen.getByRole("link", { name: "Catalog editor" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  fireEvent.click(toggle);
  window.localStorage.removeItem("playora.admin.sidebar");
});

it("opens the account menu with account pages and sign-out, and closes it with Escape", () => {
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell
        session={sessionSchema.parse(base)}
        title="Overview"
        navigation={<button type="button">Sign out</button>}
      >
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const button = screen.getByRole("button", { name: "Account menu, Guide" });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("combobox", { name: "Language" })).toBeNull();
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("en");
  for (const [name, href] of [
    ["Profile", "/admin/account/settings"],
    ["Security", "/admin/account/security"],
    ["Sessions", "/admin/account/sessions"],
    ["Recovery codes", "/admin/account/recovery"],
    ["Preferences", "/admin/account/preferences"],
  ] as const)
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  expect(screen.getByRole("button", { name: "Sign out" })).toBeVisible();
  fireEvent.keyDown(screen.getByRole("link", { name: "Profile" }), {
    key: "Escape",
  });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).toHaveFocus();
});

function stubWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(min-width: 768px)" ? !narrow : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

it("opens the phone menu as a sheet and says editors need a larger screen under the page header", () => {
  stubWidth(true);
  try {
    const { container } = render(
      <MemoryRouter initialEntries={["/admin/news/abc"]}>
        <AdminShell session={sessionSchema.parse(base)} title="Article editor">
          <main>
            <PageHeader title="Article editor" />
            <p>Content</p>
          </main>
        </AdminShell>
      </MemoryRouter>,
    );
    const menu = screen.getByRole("button", { name: "Menu" });
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    // §6.4 Sheet: focus moves in, the page behind is inert.
    expect(
      within(
        screen.getByRole("navigation", { name: "Staff navigation" }),
      ).getByRole("link", { name: "News" }),
    ).toHaveFocus();
    expect(container.querySelector(".admin-body")).toHaveAttribute("inert");
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(menu).toHaveFocus();
    expect(container.querySelector(".admin-body")).not.toHaveAttribute("inert");
    const note = screen.getByRole("note");
    // R-088: a full notice card; editors are read-only on phones.
    expect(note).toHaveTextContent(
      "Editing needs a larger screen. Open this page on a computer to make changes.",
    );
    expect(container.querySelector(".admin-body")).toHaveAttribute(
      "data-editor-locked",
    );
    // The note sits directly under the page header (F7).
    expect(note.previousElementSibling).toHaveClass("page-heading");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("opens the module search from a header button below 768 and returns focus on Escape", () => {
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const open = screen.getByRole("button", { name: "Find a module" });
  expect(open).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(open);
  expect(open).toHaveAttribute("aria-expanded", "true");
  const search = screen.getByRole("searchbox", { name: "Find a module" });
  expect(search).toHaveFocus();
  fireEvent.keyDown(search, { key: "Escape" });
  expect(open).toHaveAttribute("aria-expanded", "false");
  expect(open).toHaveFocus();
});

it("closes module results on an outside click and when focus leaves the search", () => {
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>
          <button type="button">Elsewhere</button>
        </main>
      </AdminShell>
    </MemoryRouter>,
  );
  const search = screen.getByRole("searchbox", { name: "Find a module" });
  fireEvent.focus(search);
  fireEvent.change(search, { target: { value: "orders" } });
  expect(
    screen.getByRole("list", { name: "Matching modules" }),
  ).toBeInTheDocument();
  fireEvent.pointerDown(screen.getByRole("main"));
  expect(
    screen.queryByRole("list", { name: "Matching modules" }),
  ).not.toBeInTheDocument();
  // Typing again reopens; Tab away closes.
  fireEvent.change(search, { target: { value: "order" } });
  expect(
    screen.getByRole("list", { name: "Matching modules" }),
  ).toBeInTheDocument();
  fireEvent.focusOut(search, {
    relatedTarget: screen.getByRole("button", { name: "Elsewhere" }),
  });
  expect(
    screen.queryByRole("list", { name: "Matching modules" }),
  ).not.toBeInTheDocument();
});

it("keeps the filtered order list in an order's breadcrumb", () => {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/admin/orders/4f2a0000-1111",
          state: { orderListSearch: "state=submitted" },
        },
      ]}
    >
      <AdminShell session={sessionSchema.parse(base)} title="Order 4f2a0000">
        <main>Order</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(crumbs.querySelector("ol")).toHaveTextContent(
    /Admin.*Orders.*Needs quote.*Order 4f2a0000/,
  );
  expect(
    within(crumbs.querySelector("ol") as HTMLElement).getByRole("link", {
      name: "Needs quote",
    }),
  ).toHaveAttribute("href", "/admin/orders?state=submitted");
});

it("keeps the review list's filter in a review's breadcrumb (round 14, S4)", () => {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/admin/reviews/730280b5-4e7a",
          state: { reviewSearch: "state=pending&after=cursor" },
        },
      ]}
    >
      <AdminShell session={sessionSchema.parse(base)} title="Review 730280b5">
        <main>Review</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(
    within(crumbs.querySelector("ol") as HTMLElement).getByRole("link", {
      name: "Reviews",
    }),
  ).toHaveAttribute("href", "/admin/reviews?state=pending&after=cursor");
  // The phone's "← Reviews" is the same way back.
  expect(crumbs.querySelector(".admin-breadcrumb-parent")).toHaveAttribute(
    "href",
    "/admin/reviews?state=pending&after=cursor",
  );
});

it.each([
  ["accounts", "inventorySearch"],
  ["finance/booster-earnings", "earningsSearch"],
  ["news", "newsSearch"],
  ["shop", "shopSearch"],
  ["discounts", "discountSearch"],
  ["submissions", "submissionListSearch"],
  ["support", "inboxSearch"],
])(
  "keeps one filtered breadcrumb and any distinct source on %s",
  (family, key) => {
    const list = "/admin/" + family;
    const search = "state=pending&after=cursor";
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: list + "/record", state: { [key]: search } },
        ]}
      >
        <AdminShell session={sessionSchema.parse(base)} title="Record">
          <RecordReturn to={list + "?" + search}>Return to list</RecordReturn>
          <RecordReturn to="/admin/media?state=ready">
            Return to source media
          </RecordReturn>
        </AdminShell>
      </MemoryRouter>,
    );
    const crumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(crumb.querySelector("ol li:nth-last-child(2) a")).toHaveAttribute(
      "href",
      list + "?" + search,
    );
    expect(crumb.querySelector(".admin-breadcrumb-parent")).toHaveAttribute(
      "href",
      list + "?" + search,
    );
    expect(screen.queryByRole("link", { name: "Return to list" })).toBeNull();
    expect(
      screen.getByRole("link", { name: "Return to source media" }),
    ).toHaveAttribute("href", "/admin/media?state=ready");
  },
);

it.each([
  // Y9: a direct visit also has one return; the breadcrumb leads to Requests.
  [undefined],
  [{ discountSearch: "tab=requests&state=pending" }],
] as const)(
  "gives a seller request one contextual return, the breadcrumb to its list",
  (state) => {
    const requests =
      "/admin/discounts?" + (state?.discountSearch ?? "tab=requests");
    render(
      <MemoryRouter
        initialEntries={[
          { pathname: "/admin/discounts/requests/record", state },
        ]}
      >
        <AdminShell session={sessionSchema.parse(base)} title="Seller request">
          <RecordReturn to={requests}>Back to seller requests</RecordReturn>
        </AdminShell>
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("navigation", { name: "Breadcrumb" })
        .querySelector(".admin-breadcrumb-parent"),
    ).toHaveAttribute("href", requests);
    // N-1: the crumb is named for the tab it lands on.
    expect(
      screen
        .getByRole("navigation", { name: "Breadcrumb" })
        .querySelector(".admin-breadcrumb-parent"),
    ).toHaveTextContent("Seller requests");
    expect(
      screen.queryByRole("link", { name: "Back to seller requests" }),
    ).not.toBeInTheDocument();
  },
);

it("keeps the collapse toggle in the rail and scrolls the current module into view after toggling", () => {
  const frame = vi
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((callback) => {
      callback(0);
      return 0;
    });
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  try {
    render(
      <MemoryRouter initialEntries={["/admin/alerts"]}>
        <AdminShell session={sessionSchema.parse(base)} title="Alerts">
          <main>Content</main>
        </AdminShell>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(scroll).toHaveBeenCalledWith({ block: "nearest" });
  } finally {
    frame.mockRestore();
    window.localStorage.removeItem("playora.admin.sidebar");
  }
});

it("does not render admin navigation for a different realm with forged capabilities", () => {
  const session = sessionSchema.parse({
    ...base,
    portal: "customer",
    user: { ...base.user, portal: "customer", role: "customer" },
  });
  render(
    <MemoryRouter>
      <AdminShell session={session} title="Administration">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("navigation", { name: "Staff navigation" }),
  ).not.toBeInTheDocument();
});

it.each([
  [true, "/admin/news/abc", true],
  [false, "/admin/news/abc", false],
  [true, "/admin/orders", false],
])(
  "makes editors read-only below 768 (narrow %s, %s)",
  (narrow, path, locked) => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(min-width: 768px)" ? !narrow : false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
    try {
      render(
        <MemoryRouter initialEntries={[path]}>
          <AdminShell session={sessionSchema.parse(base)} title="Page">
            <main>
              <h1>Page</h1>
              <button type="button">Try again</button>
              <EditorLock>
                <label>
                  Title
                  <input defaultValue="Saved title" />
                </label>
              </EditorLock>
              <a href="/admin/news">All articles</a>
            </main>
          </AdminShell>
        </MemoryRouter>,
      );
      const field = screen.getByLabelText("Title");
      if (locked) expect(field).toBeDisabled();
      else expect(field).toBeEnabled();
      // The saved value and links stay readable and usable; reading
      // controls outside the editor's form region stay enabled.
      expect(field).toHaveValue("Saved title");
      expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
      expect(screen.getByRole("link", { name: "All articles" })).toBeVisible();
      // Navigation is outside the lock.
      expect(
        within(
          screen.getByRole("navigation", { name: "Staff navigation" }),
        ).getByRole("link", { name: "Orders" }),
      ).not.toHaveAttribute("aria-disabled");
    } finally {
      vi.unstubAllGlobals();
    }
  },
);

it("keeps the focused module and breadcrumb mounted when language changes", async () => {
  const resources = await loadResources("ar", ["admin", "ui"]);
  const view = (locale: "en" | "ar") => (
    <MemoryRouter initialEntries={["/admin/orders/synthetic"]}>
      <I18nProvider locale={locale} resources={resources}>
        <AdminShell
          session={sessionSchema.parse(base)}
          title={locale === "en" ? "Manage order" : "إدارة الطلب"}
        >
          <main>Record</main>
        </AdminShell>
      </I18nProvider>
    </MemoryRouter>
  );
  const { rerender, container } = render(view("en"));
  const module = container.querySelector<HTMLAnchorElement>(
    '.admin-rail-nav a[href="/admin/orders"]',
  );
  if (!module) throw new Error("Missing orders module");
  const current = container.querySelector(
    '.admin-breadcrumbs [aria-current="page"]',
  );
  module.focus();
  rerender(view("ar"));
  expect(
    container.querySelector('.admin-rail-nav a[href^="/admin/orders"]'),
  ).toBe(module);
  expect(module).toHaveFocus();
  expect(
    container.querySelector('.admin-breadcrumbs [aria-current="page"]'),
  ).toBe(current);
});

it("treats the account listing editor as an editor page (R-088, round 10)", () => {
  expect(
    isEditorPath("/admin/accounts/5eed3820-f369-4f85-8d5f-3a627d8098d6"),
  ).toBe(true);
  expect(isEditorPath("/admin/accounts")).toBe(false);
  expect(isEditorPath("/admin/shop/suppliers")).toBe(true);
  expect(isEditorPath("/admin/shop/orders")).toBe(false);
  expect(isEditorPath("/admin/account/settings")).toBe(false);
});

// Round 13 (M1): each admin route mounts its own identity, so on every
// navigation the session read is pending for a moment. The shell used to
// swap to its signed-out tree for that read and rebuild itself, dropping
// route focus (on the page's h1) to <body>.
it("keeps the shell, and focus in it, while a navigation's session read is pending (round 13, M1)", () => {
  const authorized = sessionSchema.parse(base);
  const first = render(
    <MemoryRouter initialEntries={["/admin/orders"]}>
      <AdminShell session={authorized} title="Orders">
        <main>
          <h1 tabIndex={-1}>Orders</h1>
        </main>
      </AdminShell>
    </MemoryRouter>,
  );
  // The next page mounts its own shell, with its read still pending.
  first.unmount();
  const page = (session: typeof authorized | null, pending: boolean) => (
    <MemoryRouter initialEntries={["/admin/orders/synthetic"]}>
      <AdminShell session={session} pending={pending} title="Order synthetic">
        <main>
          <h1 tabIndex={-1}>Order synthetic</h1>
        </main>
      </AdminShell>
    </MemoryRouter>
  );
  const next = render(page(null, true));
  expect(
    screen.getByRole("complementary", { name: "Staff modules" }),
  ).toBeInTheDocument();
  const body = document.querySelector(".admin-body");
  const heading = screen.getByRole("heading", { name: "Order synthetic" });
  heading.focus();
  // The read answers: the same shell, the same body, focus where it was.
  next.rerender(page(authorized, false));
  expect(document.querySelector(".admin-body")).toBe(body);
  expect(document.activeElement).toBe(heading);
  next.unmount();
});

it("forgets the last staff session once a read says signed out (round 13, M1)", () => {
  const signedOut = sessionSchema.parse({
    ...base,
    user: null,
    capabilities: [],
  });
  const out = render(
    <MemoryRouter initialEntries={["/admin/orders"]}>
      <AdminShell session={signedOut} title="Orders">
        <main>Sign in</main>
      </AdminShell>
    </MemoryRouter>,
  );
  out.unmount();
  render(
    <MemoryRouter initialEntries={["/admin/orders"]}>
      <AdminShell session={null} pending title="Orders">
        <main>Loading</main>
      </AdminShell>
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("complementary", { name: "Staff modules" }),
  ).not.toBeInTheDocument();
});
