import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { get, post, APIError } from "../identity/api";
import Coupons from "./coupons";
import { LanguageSelector } from "../i18n/selector";
import { I18nProvider } from "../i18n/provider";
import { createFormatters } from "../i18n/format";
import { createTranslator, loadResources } from "../i18n/runtime";
import { Link } from "../portal-router";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));

it("keeps a coupon draft through language selection and guards a real departure", async () => {
  vi.mocked(get).mockResolvedValue({ coupons: [], next: "" });
  const router = createMemoryRouter(
    [
      {
        path: "/admin/coupons",
        element: (
          <>
            <LanguageSelector />
            <Coupons />
            <Link to="/admin">Leave</Link>
          </>
        ),
      },
      { path: "/admin", element: <main /> },
    ],
    { initialEntries: ["/admin/coupons?lang=en"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText("No coupons have been configured.");
  fireEvent.click(screen.getByRole("button", { name: "New coupon" }));
  fireEvent.change(screen.getByLabelText("Coupon name"), {
    target: { value: "Unsaved coupon" },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Language" }), {
    target: { value: "fr" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?lang=fr");
  });
  expect(screen.getByLabelText("Coupon name")).toHaveValue("Unsaved coupon");
  fireEvent.click(screen.getByRole("link", { name: "Leave" }));
  await screen.findByRole("alert");
  expect(router.state.location.pathname).toBe("/admin/coupons");
  document.cookie = "playora_locale=; Max-Age=0; Path=/";
});
it("distinguishes load failure from empty and resets visible scope only on explicit current-revision load", async () => {
  const definition = {
    code: "FIXTURE",
    name: "Fixture coupon",
    enabled: false,
    kind: "percentage",
    value: "5",
    currency: "USD",
    starts_at: "2026-09-28T00:00:00Z",
    ends_at: "2026-10-28T00:00:00Z",
    minimum_subtotal: "0",
    maximum_discount: "",
    global_limit: 0,
    customer_limit: 1,
    games: ["old-game"],
    services: ["old-service"],
    packages: [],
    categories: ["boosting"],
  };
  const old = { id: "coupon", version: 1, definition };
  vi.mocked(get)
    .mockRejectedValueOnce(new APIError("Temporary outage"))
    .mockResolvedValueOnce({ coupons: [old], next: "" })
    .mockResolvedValueOnce({
      coupons: [
        {
          ...old,
          version: 2,
          definition: {
            ...definition,
            games: ["current-game"],
            services: ["current-service"],
          },
        },
      ],
    });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  // DESIGN §8.5 (#654): the list's own sentence in a danger note with a
  // secondary Try again.
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The latest coupon list didn’t load.",
  );
  // In place of the list, inside its card.
  expect(
    within(screen.getByRole("region", { name: "Manage coupons" })).getByRole(
      "alert",
    ),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Try again" })).toHaveAttribute(
    "data-variant",
    "secondary",
  );
  expect(
    screen.queryByText("No coupons have been configured."),
  ).not.toBeInTheDocument();
  const retry = screen.getByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  // Try again leaves with its notice: focus goes to the list card, not body.
  await waitFor(() => {
    expect(
      screen.getByRole("region", { name: "Manage coupons" }),
    ).toHaveFocus();
  });
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Eligible game slugs"), {
    target: { value: "unsaved-game" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Check current coupon revision" }),
  );
  expect(await screen.findByText("Newer coupon revision")).toBeVisible();
  expect(screen.getByLabelText("Eligible game slugs")).toHaveValue(
    "unsaved-game",
  );
  expect(screen.getByRole("button", { name: "Save coupon" })).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard local changes and load current coupon",
    }),
  );
  expect(screen.getByLabelText("Eligible game slugs")).toHaveValue(
    "current-game",
  );
  expect(screen.getByLabelText("Eligible service keys")).toHaveValue(
    "current-service",
  );
});
it("announces an up-to-date revision check in a live region mounted beforehand", async () => {
  const old = {
    id: "coupon",
    version: 1,
    definition: {
      code: "FIXTURE",
      name: "Fixture coupon",
      enabled: false,
      kind: "percentage",
      value: "5",
      currency: "USD",
      starts_at: "2026-09-28T00:00:00Z",
      ends_at: "2026-10-28T00:00:00Z",
      minimum_subtotal: "0",
      maximum_discount: "",
      global_limit: 0,
      customer_limit: 1,
      games: [],
      services: [],
      packages: [],
      categories: ["boosting"],
    },
  };
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [old], next: "" })
    .mockResolvedValueOnce({ coupons: [old] });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  const live = screen
    .getAllByRole("status")
    .find((region) => region.classList.contains("visually-hidden"));
  expect(live).toBeDefined();
  expect(live).toBeEmptyDOMElement();
  fireEvent.click(
    screen.getByRole("button", { name: "Check current coupon revision" }),
  );
  await waitFor(() => {
    expect(live).toHaveTextContent(
      "Your draft is based on the latest saved revision.",
    );
  });
});
it("names invalid coupon fields and preserves raw numbers without sending a stale valid limit", async () => {
  vi.mocked(get).mockResolvedValue({ coupons: [], next: "" });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByText("No coupons have been configured.");
  fireEvent.click(screen.getByRole("button", { name: "New coupon" }));
  fireEvent.change(screen.getByLabelText("Coupon name"), {
    target: { value: "Keep my coupon" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save coupon" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Coupon code")).toHaveFocus(),
  );
  expect(screen.getByLabelText("Coupon name")).toHaveValue("Keep my coupon");
  expect(
    screen.getByRole("link", { name: /Coupon code: Use 3–40/ }),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

it("marks New coupon and Edit as phone-hidden entries and offers a read-only View (R-088, G1)", async () => {
  vi.mocked(get).mockResolvedValue({
    coupons: [
      {
        id: "c1",
        version: 3,
        definition: {
          code: "SEASON38",
          name: "Season coupon",
          enabled: true,
          kind: "percentage",
          value: "10",
          currency: "USD",
          starts_at: "2099-01-01T00:00:00Z",
          ends_at: "2099-02-01T00:00:00Z",
          minimum_subtotal: "1000",
          maximum_discount: "",
          // 0 means unlimited.
          global_limit: 0,
          customer_limit: 1,
          games: ["mobile-legends"],
          services: [],
          packages: [],
          categories: ["boosting"],
        },
      },
    ],
    next: "",
  });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  const edit = await screen.findByRole("button", { name: "Edit SEASON38" });
  // The admin shell hides `data-edit-entry` below 768, and
  // `data-phone-only` from 768 (shell.css).
  expect(edit.closest("[data-edit-entry]")).not.toBeNull();
  expect(
    screen
      .getByRole("button", { name: "New coupon" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  // The phone row reads like the desktop one: code, name, status.
  const view = screen.getByRole("button", {
    // The name is bidi-isolated; a no-break space keeps "revision" with its number.
    name: "SEASON38 \u2068Season coupon\u2069 · revision\u00a03 Enabled",
  });
  expect(view.closest("[data-phone-only]")).not.toBeNull();
  fireEvent.click(view);
  const facts = document.querySelector(".coupon-facts");
  expect(facts).toHaveTextContent("Season coupon");
  expect(facts).toHaveTextContent("Enabled · revision 3");
  expect(facts).toHaveTextContent("Discount10%");
  expect(facts).toHaveTextContent("Gamesmobile-legends");
  expect(facts).toHaveTextContent("ServicesAll");
  expect(facts).toHaveTextContent("Global usage limitUnlimited");
  expect(facts).toHaveTextContent("Per-customer usage limit1");
  // Read-only: nothing to type in or save.
  expect(facts?.querySelector("input, button, select, textarea")).toBeNull();
});

it("toggles both categories, switches the coupon on and lists saved revisions", async () => {
  const definition = {
    code: "FIXTURE",
    name: "Fixture coupon",
    enabled: false,
    kind: "percentage",
    value: "5",
    currency: "USD",
    starts_at: "2026-09-28T00:00:00Z",
    ends_at: "2026-10-28T00:00:00Z",
    minimum_subtotal: "0",
    maximum_discount: "",
    global_limit: 0,
    customer_limit: 1,
    games: [],
    services: [],
    packages: [],
    categories: ["boosting"],
  };
  const item = { id: "coupon", version: 2, definition };
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [item], next: "" })
    .mockResolvedValueOnce({
      coupons: [
        item,
        { ...item, version: 1, definition: { ...definition, enabled: true } },
      ],
    });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  const boosting = screen.getByRole("button", { name: "Boosting category" });
  const resale = screen.getByRole("button", {
    name: "Account resale category (platform funded)",
  });
  expect(boosting).toHaveAttribute("aria-pressed", "true");
  expect(resale).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(resale);
  expect(resale).toHaveAttribute("aria-pressed", "true");
  expect(boosting).toHaveAttribute("aria-pressed", "true");
  const enabled = screen.getByRole("switch", { name: "Enable coupon" });
  expect(enabled).toHaveAttribute("aria-checked", "false");
  fireEvent.click(enabled);
  expect(enabled).toHaveAttribute("aria-checked", "true");
  fireEvent.click(
    screen.getByRole("button", { name: "Discard changes / close" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.click(screen.getByRole("button", { name: "Show revisions" }));
  expect(await screen.findByText("Revision 1")).toBeVisible();
  expect(screen.getByText("Revision 2")).toBeVisible();
  expect(get).toHaveBeenLastCalledWith(
    "/admin/catalog/coupons/coupon/history",
    expect.anything(),
  );
});
it("links a server issue on the discount kind to the kind buttons", async () => {
  const coupon = {
    id: "coupon",
    version: 1,
    definition: {
      code: "FIXTURE",
      name: "Fixture coupon",
      enabled: false,
      kind: "percentage",
      value: "5",
      currency: "USD",
      starts_at: "2026-09-28T00:00:00Z",
      ends_at: "2026-10-28T00:00:00Z",
      minimum_subtotal: "0",
      maximum_discount: "",
      global_limit: 0,
      customer_limit: 1,
      games: ["old-game"],
      services: [],
      packages: [],
      categories: ["boosting"],
    },
  };
  vi.mocked(get).mockResolvedValue({ coupons: [coupon], next: "" });
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Check the highlighted coupon fields."), {
      code: "validation_failed",
      issues: [{ path: "kind", message: "Choose a supported kind." }],
    }),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.change(screen.getByLabelText("Coupon name"), {
    target: { value: "Renamed coupon" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save coupon" }));
  const link = await screen.findByRole("link", {
    name: /Discount kind: Choose a supported kind/,
  });
  fireEvent.click(link);
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Percentage" })).toHaveFocus();
  });
});

const historyDefinition = {
  code: "FIXTURE",
  name: "Fixture coupon",
  enabled: false,
  kind: "percentage",
  value: "5",
  currency: "USD",
  starts_at: "2026-09-28T00:00:00Z",
  ends_at: "2026-10-28T00:00:00Z",
  minimum_subtotal: "0",
  maximum_discount: "",
  global_limit: 0,
  customer_limit: 1,
  games: [],
  services: [],
  packages: [],
  categories: ["boosting"],
};
const revision = (version: number) => ({
  id: "coupon",
  version,
  definition: historyDefinition,
});
it("adds older coupon revisions under the newer ones and stops at the end", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(25)], next: "" })
    .mockResolvedValueOnce({
      coupons: Array.from({ length: 20 }, (_, i) => revision(25 - i)),
    })
    .mockResolvedValueOnce({
      coupons: Array.from({ length: 5 }, (_, i) => revision(5 - i)),
    });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.click(screen.getByRole("button", { name: "Show revisions" }));
  // Up to 25 revision rows render here; under a loaded full run jsdom can
  // take longer than findBy's default 1 s (one 1195 ms failure seen).
  const slow = { timeout: 3000 };
  expect(await screen.findByText("Revision 25", {}, slow)).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Older coupon revisions" }),
  );
  expect(await screen.findByText("Revision 1", {}, slow)).toBeVisible();
  expect(get).toHaveBeenLastCalledWith(
    "/admin/catalog/coupons/coupon/history?before=6",
    expect.anything(),
  );
  expect(screen.getByText("Revision 25")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Older coupon revisions" }),
  ).not.toBeInTheDocument();
  // The pressed button is gone: focus stays in the list, not on <body>.
  await waitFor(() => {
    expect(document.querySelector(".coupon-history-list")).toHaveFocus();
  });
});
it("keeps a press on Older coupon revisions made as soon as the page shows it (#992)", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(25)], next: "" })
    .mockResolvedValueOnce({
      coupons: Array.from({ length: 20 }, (_, i) => revision(25 - i)),
    })
    .mockResolvedValueOnce({ coupons: [revision(5)] });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  // An observer runs right after the page shows the first revisions, before
  // any effect that React leaves for later.
  const observer = new MutationObserver(() => {
    const older = screen.queryByText("Older coupon revisions");
    if (!older) return;
    observer.disconnect();
    older.click();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  fireEvent.click(screen.getByRole("button", { name: "Show revisions" }));
  expect(
    await screen.findByText("Revision 5", {}, { timeout: 3000 }),
  ).toBeVisible();
  await waitFor(() => {
    expect(document.querySelector(".coupon-history-list")).toHaveFocus();
  });
});
it("shows a saved coupon's code as a read-only field", async () => {
  vi.mocked(get).mockResolvedValueOnce({ coupons: [revision(2)], next: "" });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  const code = screen.getByRole("textbox", { name: "Coupon code" });
  expect(code).toHaveValue("FIXTURE");
  expect(code).toHaveAttribute("readonly");
  expect(code).toHaveAccessibleDescription(
    "Codes cannot be renamed or reused.",
  );
});
it("keeps focus in a first revision list shorter than a page", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(3)], next: "" })
    .mockResolvedValueOnce({
      coupons: [revision(3), revision(2), revision(1)],
    });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  const show = screen.getByRole("button", { name: "Show revisions" });
  show.focus();
  fireEvent.click(show);
  expect(await screen.findByText("Revision 1")).toBeVisible();
  // The only page: the button goes, so focus moves into the list.
  expect(
    screen.queryByRole("button", { name: "Older coupon revisions" }),
  ).not.toBeInTheDocument();
  await waitFor(() => {
    expect(document.querySelector(".coupon-history-list")).toHaveFocus();
  });
});
it("leaves focus on Older coupon revisions when that page fails", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(30)], next: "" })
    .mockResolvedValueOnce({
      coupons: Array.from({ length: 20 }, (_, i) => revision(30 - i)),
    })
    .mockRejectedValueOnce(new APIError("Temporarily unavailable"));
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.click(screen.getByRole("button", { name: "Show revisions" }));
  const older = await screen.findByRole("button", {
    name: "Older coupon revisions",
  });
  older.focus();
  fireEvent.click(older);
  // Busy keeps focus on the button (#637).
  expect(older).toHaveAttribute("aria-disabled", "true");
  expect(older).toHaveAttribute("aria-busy", "true");
  expect(older).toHaveFocus();
  expect(await screen.findByText("Temporarily unavailable")).toBeVisible();
  // Still there for a retry, and focus did not jump into the list.
  await waitFor(() => {
    expect(older).toBeEnabled();
  });
  expect(older).toBeInTheDocument();
  expect(document.querySelector(".coupon-history-list")).not.toHaveFocus();
});
it("says Saving only while a save runs, not during other coupon actions", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(2)], next: "" })
    .mockReturnValueOnce(new Promise(() => {}));
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.click(screen.getByRole("button", { name: "Show revisions" }));
  const save = screen.getByRole("button", { name: "Save coupon" });
  expect(save).not.toHaveAttribute("aria-busy");
  expect(save).toBeDisabled();
});
it("holds the list's Try again while another coupon action runs (#654)", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(2)], next: "" })
    .mockRejectedValueOnce(new APIError("Temporary outage"))
    .mockReturnValueOnce(new Promise(() => {}));
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Edit FIXTURE" }));
  fireEvent.click(screen.getByRole("button", { name: "Refresh coupon list" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The latest coupon list didn’t load.",
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  // Revisions load as a coupon action; a reload now could overwrite them.
  fireEvent.click(screen.getByRole("button", { name: "Show revisions" }));
  expect(screen.getByRole("button", { name: "Try again" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});
it("announces a list refresh without painting it, so the list does not move", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({ coupons: [revision(2)], next: "" })
    .mockReturnValueOnce(new Promise(() => {}));
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Edit FIXTURE" });
  fireEvent.click(screen.getByRole("button", { name: "Refresh coupon list" }));
  expect(await screen.findByText("Loading coupons…")).toHaveClass(
    "ui-visually-hidden",
  );
});
it("fills the empty editor column with a choose-a-coupon note until one is opened", async () => {
  vi.mocked(get).mockResolvedValueOnce({ coupons: [revision(2)], next: "" });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  const edit = await screen.findByRole("button", { name: "Edit FIXTURE" });
  // It stands in for the editor card, whose head is an h2.
  expect(
    screen.getByRole("heading", {
      level: 2,
      name: "Choose a coupon to view or edit it.",
    }),
  ).toBeInTheDocument();
  fireEvent.click(edit);
  expect(
    screen.queryByText("Choose a coupon to view or edit it."),
  ).not.toBeInTheDocument();
});
it("leaves the editor column blank when no coupon exists yet", async () => {
  vi.mocked(get).mockResolvedValueOnce({ coupons: [], next: "" });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    await screen.findByText("No coupons have been configured."),
  ).toBeVisible();
  expect(
    screen.queryByText("Choose a coupon to view or edit it."),
  ).not.toBeInTheDocument();
});

it.each(["en", "ar"] as const)(
  "shows a fixed coupon's amounts as money in its own currency, in %s (#652)",
  async (locale) => {
    vi.mocked(get).mockResolvedValue({
      coupons: [
        {
          id: "c1",
          version: 1,
          definition: {
            code: "FIXED12",
            name: "Fixed coupon",
            enabled: true,
            kind: "fixed",
            value: "1250",
            currency: "EUR",
            starts_at: "2099-01-01T00:00:00Z",
            ends_at: "2099-02-01T00:00:00Z",
            // Both validators accept a zero fraction on a whole amount.
            minimum_subtotal: "100000.00",
            maximum_discount: "2500",
            global_limit: 0,
            customer_limit: 1,
            games: [],
            services: [],
            packages: [],
            categories: ["boosting"],
          },
        },
      ],
      next: "",
    });
    const resources = await loadResources(locale, ["catalogAdmin"]);
    const t = createTranslator(locale, resources, "catalogAdmin");
    const router = createMemoryRouter(
      [{ path: "/admin/coupons", element: <Coupons /> }],
      { initialEntries: ["/admin/coupons"] },
    );
    render(
      <I18nProvider locale={locale} resources={resources}>
        <RouterProvider router={router} />
      </I18nProvider>,
    );
    await screen.findAllByText("FIXED12");
    const view = screen
      .getAllByRole("button")
      .find((button) => button.closest(".coupon-view"));
    fireEvent.click(view as HTMLElement);
    const facts = document.querySelector(".coupon-facts");
    expect(facts).not.toBeNull();
    const { formatMoney } = createFormatters(locale);
    for (const [key, minor] of [
      ["discount", "1250"],
      ["minimumSubtotal", "100000"],
      ["maximumDiscount", "2500"],
    ] as const)
      expect(facts).toHaveTextContent(
        (t(`coupons.facts.${key}`) + formatMoney(minor, "EUR")).replace(
          /\s+/gu,
          " ",
        ),
      );
    if (locale === "en") {
      expect(facts).toHaveTextContent("DiscountEUR 12.50");
      expect(facts).toHaveTextContent("Minimum subtotalEUR 1000.00");
      expect(facts).toHaveTextContent("Maximum discountEUR 25.00");
    }
    // Real amounts carry the staff money style (DESIGN.md §6.8).
    expect(facts?.querySelectorAll(".staff-money")).toHaveLength(3);
    // Never the raw minor units.
    expect(facts).not.toHaveTextContent(/100000|2500\b|1250\b/);
  },
);

it.each([
  ["JPY", "1250", "0 minor units JPY"],
  ["KWD", "1250", "0 minor units KWD"],
  ["KWD", "5", "0 minor units KWD"],
  // Bad data in a two-decimal currency is labelled too, never shown as money.
  ["EUR", "1.0.0", "EUR 0.00"],
  ["EUR", "5.5", "EUR 0.00"],
  // A well-formed code the backend refuses: Intl calls it two-decimal.
  ["BTC", "100000000", "0 minor units BTC"],
] as const)(
  "labels %s minor units %s as minor units, never as an amount (#652, #706)",
  async (currency, value, minimum) => {
    vi.mocked(get).mockResolvedValue({
      coupons: [
        {
          id: "c1",
          version: 1,
          definition: {
            code: "EXPONENT",
            name: "Exponent coupon",
            enabled: true,
            kind: "fixed",
            value,
            currency,
            starts_at: "2099-01-01T00:00:00Z",
            ends_at: "2099-02-01T00:00:00Z",
            minimum_subtotal: "0",
            maximum_discount: "",
            global_limit: 0,
            customer_limit: 1,
            games: [],
            services: [],
            packages: [],
            categories: ["boosting"],
          },
        },
      ],
      next: "",
    });
    const router = createMemoryRouter(
      [{ path: "/admin/coupons", element: <Coupons /> }],
      { initialEntries: ["/admin/coupons"] },
    );
    render(<RouterProvider router={router} />);
    await screen.findAllByText("EXPONENT");
    fireEvent.click(
      screen
        .getAllByRole("button")
        .find((button) => button.closest(".coupon-view")) as HTMLElement,
    );
    const facts = document.querySelector(".coupon-facts");
    expect(facts).not.toBeNull();
    // The real currency code stays, and the stored value is never shifted by
    // two decimals or read as a whole amount.
    expect(facts).toHaveTextContent(`Discount${value} minor units ${currency}`);
    // A labelled fallback is never styled as money.
    const discount = Array.from(facts?.querySelectorAll("dt") ?? []).find(
      (term) => term.textContent === "Discount",
    )?.nextElementSibling;
    expect(discount).toHaveTextContent(`${value} minor units ${currency}`);
    expect(discount?.querySelector(".staff-money")).toBeNull();
    expect(facts).toHaveTextContent(`Minimum subtotal${minimum}`);
  },
);

it("returns focus to the coupon's row, or the list card for a new one, when the editor closes (#656)", async () => {
  vi.mocked(get).mockResolvedValue({
    coupons: [
      {
        id: "c1",
        version: 3,
        definition: {
          code: "SEASON38",
          name: "Season coupon",
          enabled: true,
          kind: "percentage",
          value: "10",
          currency: "USD",
          starts_at: "2099-01-01T00:00:00Z",
          ends_at: "2099-02-01T00:00:00Z",
          minimum_subtotal: "1000",
          maximum_discount: "",
          global_limit: 0,
          customer_limit: 1,
          games: [],
          services: [],
          packages: [],
          categories: ["boosting"],
        },
      },
    ],
    next: "",
  });
  const router = createMemoryRouter(
    [{ path: "/admin/coupons", element: <Coupons /> }],
    { initialEntries: ["/admin/coupons"] },
  );
  render(<RouterProvider router={router} />);
  const row = await screen.findByRole("button", { name: "Edit SEASON38" });
  // Unedited: closing lands on the row.
  fireEvent.click(row);
  fireEvent.click(
    await screen.findByRole("button", { name: "Discard changes / close" }),
  );
  expect(screen.getByRole("button", { name: "Edit SEASON38" })).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Edit SEASON38" }));
  // Edit a field, so the list is locked while the editor is dirty.
  fireEvent.change(await screen.findByLabelText("Coupon code"), {
    target: { value: "SEASON39" },
  });
  const close = screen.getByRole("button", {
    name: "Discard changes / close",
  });
  close.focus();
  fireEvent.click(close);
  expect(close).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Edit SEASON38" })).toHaveFocus();
  // A new coupon has no row: the list card takes focus.
  fireEvent.click(screen.getByRole("button", { name: "New coupon" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Discard changes / close" }),
  );
  expect(screen.getByRole("region", { name: "Manage coupons" })).toHaveFocus();
});
