import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  APIError,
  command,
  get,
  sessionSchema,
  userSchema,
} from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import Directory from "./directory";
import Governance from "./governance";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  command: vi.fn(),
}));
const show = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const hide = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});
afterAll(() => {
  if (show)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", show);
  if (hide) Object.defineProperty(HTMLDialogElement.prototype, "close", hide);
});
afterEach(() => {
  vi.clearAllMocks();
  delete document.body.dataset.portal;
});
/** Staff have no record page: the row's one link opens the access record. */
async function openAccess() {
  // The table's link; jsdom also renders the narrow-screen card list.
  fireEvent.click(
    within(await screen.findByRole("table")).getByRole("link", {
      name: "Target Administrator",
    }),
  );
  return screen.findByRole("dialog", {
    name: "Access: Target Administrator",
  });
}
function Back() {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => {
        void navigate(-1);
      }}
    >
      History back
    </button>
  );
}
function mount(
  owner = true,
  audit = false,
  refresh = vi.fn(async () => {}),
  audience: "customer" | "booster" | "admin" = "admin",
  initialEntry?: string,
) {
  document.body.dataset.portal = "admin";
  const session = sessionSchema.parse({
    user: {
      id: "staff",
      portal: "admin",
      email: "staff@example.test",
      display_name: "Staff",
      staff_alias: "Guide",
      role: owner ? "owner" : "administrator",
      suspended: false,
      mfa_enabled: true,
      notify_updates: true,
    },
    portal: "admin",
    csrf_token: "a".repeat(64),
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: owner ? ["admin", "owner"] : ["admin"],
    terms_version: "test",
    terms_url: "/terms",
  });
  render(
    <MemoryRouter
      initialEntries={[
        initialEntry ??
          (audit
            ? "/admin?view=audit&action=old"
            : audience === "admin"
              ? "/admin/team/staff?role=administrator&state=active"
              : audience === "booster"
                ? "/admin/team/boosters"
                : "/admin/customers"),
      ]}
    >
      <AuthorizedIdentity.Provider value={{ session, refresh }}>
        <Back />
        {audit ? <Governance /> : <Directory audience={audience} />}
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
}

const directoryUser = userSchema.parse({
  id: "target-admin",
  portal: "admin",
  email: "target@example.test",
  display_name: "Target Administrator",
  staff_alias: "Guide",
  role: "administrator",
  suspended: false,
  mfa_enabled: true,
  notify_updates: true,
  email_verified: true,
  deleted: false,
});

function submitUserAction(name: string) {
  const button = screen.getByRole("button", { name });
  const form = button.closest("form");
  if (!form) throw new Error("Missing action form");
  for (const checkbox of within(form).queryAllByRole("checkbox"))
    fireEvent.click(checkbox);
  button.focus();
  fireEvent.submit(form);
}

it.each([
  ["Change role", "Role updated and active sessions revoked."],
  ["Revoke all active sessions", "All active sessions revoked."],
  ["Suspend account", "Account suspended."],
])(
  "keeps completion context and focuses the refreshed identity after %s",
  async (action, message) => {
    const refresh = vi.fn(async () => {});
    let completeRead:
      | ((page: { users: (typeof directoryUser)[]; next: string }) => void)
      | undefined;
    vi.mocked(get).mockResolvedValueOnce({ users: [directoryUser], next: "" });
    vi.mocked(command).mockResolvedValue(undefined);
    mount(true, false, refresh);
    const dialog = await openAccess();
    if (action === "Change role")
      fireEvent.change(within(dialog).getByRole("combobox", { name: "Role" }), {
        target: { value: "owner" },
      });
    vi.mocked(get).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          completeRead = resolve;
        }),
    );
    submitUserAction(action);
    await screen.findByText(`Target Administrator: ${message}`);
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.getByText("Loading identities…")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Staff directory" }),
    ).not.toHaveFocus();
    // The loading render precedes useResource's passive request effect.
    // Await the request itself before releasing its deliberately held response.
    await waitFor(() => {
      expect(completeRead).toBeTypeOf("function");
    });
    await act(async () => {
      if (!completeRead) throw new Error("Directory was not refreshed");
      completeRead({
        users: [
          {
            ...directoryUser,
            role: action === "Change role" ? "owner" : directoryUser.role,
            suspended: action === "Suspend account",
          },
        ],
        next: "",
      });
      await Promise.resolve();
    });
    // The refreshed identity keeps focus in its still-open record view.
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "target@example.test" }),
      ).toHaveFocus();
    });
    expect(
      screen.getByRole("dialog", { name: "Access: Target Administrator" }),
    ).toBeVisible();
    expect(
      screen.getByText(`Target Administrator: ${message}`),
    ).toHaveAttribute("role", "status");
    // Ordinary later refreshes never steal focus or repeat a completion transition.
    vi.mocked(get).mockResolvedValue({ users: [directoryUser], next: "" });
    const manualRefresh = screen.getByRole("button", {
      name: "Refresh directory",
    });
    manualRefresh.focus();
    fireEvent.click(manualRefresh);
    await waitFor(() =>
      expect(screen.queryByText("Loading identities…")).not.toBeInTheDocument(),
    );
    expect(manualRefresh).toHaveFocus();
  },
);

it.each(["absent", "unavailable"])(
  "returns completed directory action focus to the heading when the refreshed identity is %s",
  async (outcome) => {
    vi.mocked(get).mockResolvedValueOnce({ users: [directoryUser], next: "" });
    vi.mocked(command).mockResolvedValue(undefined);
    mount();
    await openAccess();
    if (outcome === "absent")
      vi.mocked(get).mockResolvedValueOnce({ users: [], next: "" });
    else vi.mocked(get).mockRejectedValueOnce(new APIError("unavailable"));
    submitUserAction("Revoke all active sessions");
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Staff directory" }),
      ).toHaveFocus(),
    );
    expect(
      screen.getByText("Target Administrator: All active sessions revoked."),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.querySelector("dialog[open]")).toBeNull();
    });
    expect(
      screen.getByRole("heading", { name: "Staff directory" }),
    ).toHaveFocus();
    expect(
      screen.queryByRole("link", { name: "Target Administrator" }),
    ).not.toBeInTheDocument();
  },
);

it("keeps failed actions in their form without announcing completion or refreshing authority", async () => {
  const refresh = vi.fn(async () => {});
  vi.mocked(get).mockResolvedValue({ users: [directoryUser], next: "" });
  vi.mocked(command).mockRejectedValueOnce(new APIError("forbidden"));
  mount(true, false, refresh);
  const dialog = await openAccess();
  submitUserAction("Revoke all active sessions");
  await screen.findByText("forbidden");
  expect(
    screen.queryByText("Target Administrator: All active sessions revoked."),
  ).not.toBeInTheDocument();
  expect(refresh).not.toHaveBeenCalled();
  expect(dialog).toBeVisible();
  expect(
    within(dialog).getByRole("button", { name: "Revoke all active sessions" }),
  ).toBeVisible();
});

it.each(["empty", "unavailable"])(
  "returns resolved recovery focus to its queue with persistent success when reload is %s",
  async (outcome) => {
    const recovery = {
      id: "recovery-one",
      user_id: "target-admin",
      new_email: "recovery@example.test",
      created_at: "2026-10-08T00:00:00Z",
    };
    let resolved = false;
    vi.mocked(get).mockImplementation((path) => {
      if (!path.includes("recoveries"))
        return Promise.resolve({ audits: [], next: "" });
      if (!resolved) return Promise.resolve({ recoveries: [recovery] });
      return outcome === "empty"
        ? Promise.resolve({ recoveries: [] })
        : Promise.reject(new APIError("unavailable"));
    });
    vi.mocked(command).mockImplementationOnce(() => {
      resolved = true;
      return Promise.resolve();
    });
    mount(true, true);
    await screen.findByText("Requested destination: recovery@example.test");
    fireEvent.change(
      screen.getByLabelText("Independent support case reference"),
      { target: { value: "case-fixture" } },
    );
    submitUserAction("Resolve recovery");
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Account recovery requests" }),
      ).toHaveFocus(),
    );
    expect(
      screen.getByText("Recovery for target-admin rejected."),
    ).toHaveAttribute("role", "status");
    expect(
      screen.queryByText("Requested destination: recovery@example.test"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Resolve recovery" }),
    ).not.toBeInTheDocument();
  },
);
it("keeps directory role filters across pagination and history and keeps verification in context", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "next-page" });
  mount();
  await screen.findByText(/No matching identities/);
  // Role is one of the grouped filters (§6.9 ListFilters); applied values
  // show as removable chips.
  expect(
    screen.getByRole("button", {
      name: "Remove role filter: Administrator",
    }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  const filters = screen.getByRole("dialog", { name: "Filter staff" });
  expect(within(filters).getByRole("combobox", { name: "Role" })).toHaveValue(
    "administrator",
  );
  fireEvent.change(within(filters).getByRole("combobox", { name: "Role" }), {
    target: { value: "owner" },
  });
  fireEvent.click(
    within(filters).getByRole("button", { name: "Apply filters" }),
  );
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("role=owner"),
      expect.anything(),
      expect.any(String),
    );
  });
  fireEvent.click(screen.getByRole("link", { name: /^Next/ }));
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringMatching(/role=owner.*after=next-page/),
      expect.anything(),
      expect.any(String),
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "History back" }));
  fireEvent.click(screen.getByRole("button", { name: "History back" }));
  await waitFor(() => {
    expect(
      screen.getByRole("button", {
        name: "Remove role filter: Administrator",
      }),
    ).toBeInTheDocument();
  });
  expect(
    screen.queryByRole("button", { name: /Verify email again/ }),
  ).not.toBeInTheDocument();
});
it("removes stale results after a failed directory read and keeps refresh available", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  mount();
  await screen.findByText(/No matching identities/);
  const error = new APIError("unavailable");
  error.status = 503;
  vi.mocked(get).mockRejectedValue(error);
  fireEvent.click(screen.getByRole("button", { name: "Refresh directory" }));
  await waitFor(() => {
    expect(
      screen.queryByText(/No matching identities/),
    ).not.toBeInTheDocument();
  });
  expect(
    screen.getByRole("button", { name: "Refresh directory" }),
  ).toBeInTheDocument();
});
it("keeps audit filters through history and keeps verification in context", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("recoveries")
        ? { recoveries: [] }
        : { audits: [], next: "" },
    ),
  );
  mount(true, true);
  await screen.findByText("No audit entries match these filters.");
  fireEvent.change(screen.getByLabelText("Exact audit action"), {
    target: { value: "catalog.publish" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Filter audit" }));
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      expect.stringContaining("action=catalog.publish"),
      expect.anything(),
      expect.any(String),
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "History back" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Exact audit action")).toHaveValue("old");
  });
  expect(
    screen.queryByRole("button", { name: /Verify email again/ }),
  ).not.toBeInTheDocument();
});
it("does not fetch owner evidence for an administrator", () => {
  mount(false, true);
  expect(screen.getByText(/require an owner session/)).toBeInTheDocument();
  expect(get).not.toHaveBeenCalled();
});

it("separates the booster directory from customer records while preserving admin auth context", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  mount(
    false,
    false,
    vi.fn(async () => {}),
    "booster",
  );
  await screen.findByText(/No matching identities/);
  expect(
    screen.getByRole("heading", { name: "Booster directory" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Create staff access" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Workspace")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("portal_filter=booster"),
      expect.anything(),
      "admin",
    );
  });
});

it("clears directory filters without crossing the selected staff audience", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  mount();
  await screen.findByText(/No matching identities/);
  fireEvent.change(
    screen.getByLabelText("Search email, display name or full user ID"),
    { target: { value: "someone" } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("search=someone"),
      expect.anything(),
      "admin",
    );
  });
  // ListFilters' Clear all (§6.9) removes every applied filter.
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(
    screen.getByLabelText("Search email, display name or full user ID"),
  ).toHaveValue("");
  expect(
    screen.queryByRole("button", { name: /^Remove / }),
  ).not.toBeInTheDocument();
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      "/admin/users?search=&state=&role=&portal_filter=admin&after=",
      expect.anything(),
      "admin",
    );
  });
});

it.each([
  ["portal_filter=booster", "Booster directory"],
  ["role=owner", "Staff directory"],
])(
  "keeps the actual audience visible for legacy %s links",
  async (query, heading) => {
    vi.mocked(get).mockResolvedValue({ users: [], next: "" });
    mount(
      true,
      false,
      vi.fn(async () => {}),
      "customer",
      `/admin/customers?${query}`,
    );
    await screen.findByText(/No matching identities/);
    expect(screen.getByRole("heading", { name: heading })).not.toHaveClass(
      "sr-only",
    );
  },
);

it("hides recovery decisions on an admin phone and keeps a read-only line with the notice (round 11, J2)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("recoveries")
        ? {
            recoveries: [
              {
                id: "recovery-two",
                user_id: "5eed819a-a8d2-4736-81b1-06bfdc29d800",
                new_email: "recovery@example.test",
                created_at: "2026-10-08T00:00:00Z",
              },
            ],
          }
        : { audits: [], next: "" },
    ),
  );
  mount(true, true);
  await screen.findByText("Requested destination: recovery@example.test");
  // The decision form (its choice, checkbox and button) is hidden below 768
  // by the admin shell's `data-edit-entry` rule.
  const resolve = screen.getByRole("button", { name: "Resolve recovery" });
  expect(resolve.closest("[data-edit-entry]")).not.toBeNull();
  for (const box of screen.getAllByRole("checkbox"))
    expect(box.closest("[data-edit-entry]")).not.toBeNull();
  // A phone shows the notice card and the request, read-only.
  const note = screen.getByRole("note");
  expect(note).toHaveAttribute("data-phone-only");
  expect(note).toHaveTextContent("Editing needs a larger screen.");
  const line = document.querySelector(".admin-recovery-summary");
  expect(line).toHaveAttribute("data-phone-only");
  expect(line).toHaveTextContent("5eed819a");
  expect(line?.querySelector("input, textarea, select")).toBeNull();
});

it("shows each customer's order count and last order, on the table and the phone card (card #150)", async () => {
  const customer = {
    id: "customer-a",
    portal: "customer",
    email: "a@example.test",
    display_name: "Ada Buyer",
    staff_alias: "",
    role: "customer",
    suspended: false,
    mfa_enabled: false,
    notify_updates: true,
  };
  vi.mocked(get).mockResolvedValue({
    users: [
      { ...customer, order_count: 3, last_order_at: "2026-11-29T09:57:00Z" },
      {
        ...customer,
        id: "customer-b",
        email: "b@example.test",
        display_name: "Bo Browser",
        order_count: 0,
      },
    ],
    next: "",
  });
  mount(
    true,
    false,
    vi.fn(async () => {}),
    "customer",
  );
  const table = await screen.findByRole("table");
  for (const header of ["Paid orders", "Last paid order"])
    expect(
      within(table).getByRole("columnheader", { name: header }),
    ).toBeInTheDocument();
  const buyer = within(table)
    .getByRole("link", { name: "Ada Buyer" })
    .closest("tr") as HTMLElement;
  expect(within(buyer).getByText("3")).toBeInTheDocument();
  expect(
    buyer.querySelector('time[datetime="2026-11-29T09:57:00Z"]'),
  ).not.toBeNull();
  const browser = within(table)
    .getByRole("link", { name: "Bo Browser" })
    .closest("tr") as HTMLElement;
  expect(within(browser).getByText("0")).toBeInTheDocument();
  // No last order: the cell stays empty rather than repeat the 0.
  expect(browser.querySelector("time")).toBeNull();
  // The phone card carries the same facts (R-091).
  expect(
    screen.getByText(/^3 paid orders · Last paid order /),
  ).toBeInTheDocument();
  expect(screen.getByText("0 paid orders")).toBeInTheDocument();
});
it("opens a customer's profile from their row and a booster's wallet record from theirs (#527)", async () => {
  for (const [portal, role, href] of [
    ["customer", "customer", "/admin/customers/person-1"],
    ["booster", "booster", "/admin/finance/wallets/person-1"],
  ] as const) {
    vi.mocked(get).mockResolvedValue({
      users: [
        {
          ...directoryUser,
          id: "person-1",
          portal,
          role,
          display_name: "Row Person",
        },
      ],
      next: "",
    });
    mount(
      false,
      false,
      vi.fn(async () => {}),
      portal,
    );
    expect(
      within(await screen.findByRole("table")).getByRole("link", {
        name: "Row Person",
      }),
    ).toHaveAttribute("href", href);
    cleanup();
  }
});
