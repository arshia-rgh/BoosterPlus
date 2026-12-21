import "../../tests/dialog";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import AdminShell, { isEditorPath } from "./shell";
import { sessionSchema } from "../identity/api";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { RecordShell } from "../ui/record-shell";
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
      screen.queryByRole("navigation", { name: "Admin navigation" }),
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
  const nav = screen.getByRole("navigation", { name: "Admin navigation" });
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

it("groups modules as Work, People, Money, Catalog & shop, Content and System, all shown at once", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const nav = screen.getByRole("navigation", { name: "Admin navigation" });
  expect(
    [...nav.querySelectorAll(".side-h")].map((node) => node.textContent),
  ).toEqual(["Work", "People", "Money", "Catalog & shop", "Content", "System"]);
  // No accordion: every group's modules are listed without opening anything.
  expect(nav.querySelector("button")).toBeNull();
  expect(within(nav).getByRole("link", { name: "Finance" })).toHaveAttribute(
    "href",
    "/admin/finance",
  );
  expect(
    nav.querySelector('[href="/admin/finance"]')?.closest(".staff-group"),
  ).toHaveTextContent("Money");
  // Each module has its own icon.
  const icons = [...nav.querySelectorAll(".navl use")].map((use) =>
    use.getAttribute("href"),
  );
  expect(icons.length).toBeGreaterThan(0);
  expect(new Set(icons).size).toBe(icons.length);
  // Owner-only modules are hidden, not disabled.
  expect(nav.querySelector('[href="/admin/privacy"]')).toBeNull();
  expect(nav.querySelector('[href="/admin/shop/orders"]')).not.toBeNull();
  expect(nav.querySelector('[href="/admin/shop/suppliers"]')).not.toBeNull();
  expect(
    nav.querySelector('[href="/admin"][aria-current="page"]'),
  ).not.toBeNull();
  expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  // The Admin pill and the person in the top bar.
  expect(container.querySelector(".staff-aside .staff-pill")).toHaveTextContent(
    "Admin",
  );
  expect(container.querySelector(".staff-person")).toHaveTextContent(
    "Guide · Administrator",
  );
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
      .getByRole("navigation", { name: "Admin navigation" })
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
  // The language selector is in the side menu's foot, not the account menu.
  const language = screen.getByRole("combobox", { name: "Language" });
  expect(language).toHaveValue("en");
  expect(language.closest(".staff-aside .staff-foot")).not.toBeNull();
  const panel = document.getElementById(
    button.getAttribute("aria-controls") ?? "",
  );
  expect(panel).not.toContainElement(language);
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(panel).toBeVisible();
  expect(panel).toHaveTextContent("Administrator · MFA verified");
  expect(
    within(panel as HTMLElement).getByRole("link", { name: /View storefront/ }),
  ).toHaveAttribute("href", "/");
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

it("opens the phone navigation as a sheet and says editors need a larger screen under the page header", () => {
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
    const menu = screen.getByRole("button", { name: "Open navigation" });
    menu.focus();
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
    // §6.4 Sheet: a modal dialog; focus moves to the current module. The
    // page behind is inert through the native top layer (browser tests).
    const sheet = screen.getByRole("dialog", { name: "Admin navigation" });
    expect(sheet).toHaveAttribute("open");
    expect(
      within(
        within(sheet).getByRole("navigation", { name: "Admin navigation" }),
      ).getByRole("link", { name: "News" }),
    ).toHaveFocus();
    fireEvent(sheet, new Event("cancel", { cancelable: true }));
    expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(menu).toHaveFocus();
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

// Card #655: on a record whose own title is the h1 (the page header's h1
// is left out), the phone notice follows the record's visible header.
it("puts the phone notice under a record's own title", () => {
  stubWidth(true);
  try {
    render(
      <MemoryRouter initialEntries={["/admin/shop/abc"]}>
        <PageTitleProvider>
          <AdminShell session={sessionSchema.parse(base)} title="Product">
            <main>
              <PageHeader title="Product" concealed />
              <RecordShell
                id="abc"
                title="Product"
                heading="Weekly Diamond Pass"
                workspace="Admin workspace"
                status={<span>Published</span>}
                sections={[{ id: "overview", label: "Overview" }]}
              >
                {() => <p>Editor</p>}
              </RecordShell>
            </main>
          </AdminShell>
        </PageTitleProvider>
      </MemoryRouter>,
    );
    const notes = screen.getAllByRole("note");
    expect(notes).toHaveLength(1);
    const title = screen.getByRole("heading", {
      level: 1,
      name: "Weekly Diamond Pass",
    });
    expect(notes[0]?.previousElementSibling).toBe(title.closest("header"));
    expect(document.querySelector(".page-heading")).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

// Card #655: under a record's bordered header the notice keeps its own
// 20 px; the discount record's grid gap spaces it instead.
it("spaces the phone notice from a record's bordered header", () => {
  const css = readFileSync("app/admin/shell.css", "utf8");
  expect(css).toMatch(
    /\.record-heading:not\(\.discount-record-heading\) \+ \.admin-small-screen \{\s*margin-block-start: var\(--space-5\);/,
  );
  // Grid items keep margins: the discount grid's gap alone spaces it.
  expect(css).toMatch(
    /\.discount-record > \.admin-small-screen \{\s*margin-block-end: 0;/,
  );
  // One text size wherever it sits, records' .staff-page included.
  expect(css).toMatch(
    /\.admin-small-screen > p \{[^}]*font-size: var\(--fs-control\);/,
  );
});

it("keeps the module search a field below 768, with no separate toggle", () => {
  stubWidth(true);
  try {
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AdminShell session={sessionSchema.parse(base)} title="Overview">
          <main>Content</main>
        </AdminShell>
      </MemoryRouter>,
    );
    const search = screen.getByRole("searchbox", { name: "Find a module" });
    expect(search.closest(".staff-top")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Find a module" })).toBeNull();
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(search).toHaveFocus();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("links the top bar's bell to Activity", () => {
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={sessionSchema.parse(base)} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const tools = document.querySelector<HTMLElement>(".staff-tools");
  expect(
    within(tools as HTMLElement).getByRole("link", { name: "Activity" }),
  ).toHaveAttribute("href", "/admin/notifications");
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
    screen.queryByRole("navigation", { name: "Admin navigation" }),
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
          screen.getByRole("navigation", { name: "Admin navigation" }),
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
    '.staff-aside .staff-nav a[href="/admin/orders"]',
  );
  if (!module) throw new Error("Missing orders module");
  const current = container.querySelector(
    '.admin-breadcrumbs [aria-current="page"]',
  );
  module.focus();
  rerender(view("ar"));
  expect(
    container.querySelector('.staff-aside .staff-nav a[href^="/admin/orders"]'),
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
    screen.getByRole("navigation", { name: "Admin navigation" }),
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
    screen.queryByRole("navigation", { name: "Admin navigation" }),
  ).not.toBeInTheDocument();
});
