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
  actionVerifiedEvent,
  APIError,
  command,
  get,
  query,
  sessionSchema,
  userSchema,
} from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import Directory from "./directory";
import Governance from "./governance";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  query: vi.fn(),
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
/** Opens a staff row's Manage access dialog (`?access=<id>`). */
async function openAccess() {
  fireEvent.click(
    within(await screen.findByRole("table")).getByRole("link", {
      name: "Manage access for Target Administrator",
    }),
  );
  return screen.findByRole("dialog", { name: "Manage access" });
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
        {/* The route's header: Directory portals its actions into it. */}
        <PageTitleProvider>
          <PageHeader title="Directory" afterSlot />
          <Back />
          {audit ? <Governance /> : <Directory audience={audience} />}
        </PageTitleProvider>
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
/** The staff directory without a role filter (see the `?role=` test). */
const staffEntry = "/admin/team/staff?state=active";
type Page = { users: (typeof directoryUser)[]; next: string };
/**
 * Directory reads answer from `page()`; a person's sessions read answers
 * with no sessions.
 */
function serve(page: (path: string) => Promise<Page>) {
  vi.mocked(get).mockImplementation((path: string) =>
    path.endsWith("/sessions") ? Promise.resolve({ sessions: [] }) : page(path),
  );
}
function directoryReads() {
  return vi
    .mocked(get)
    .mock.calls.map((call) => call[0])
    .filter((path) => path.startsWith("/admin/users?"));
}

it.each([
  ["Change role", "Role updated and active sessions revoked."],
  ["Revoke all active sessions", "All active sessions revoked."],
  ["Suspend account", "Account suspended."],
])(
  "keeps completion context and focuses the refreshed identity after %s",
  async (action, message) => {
    const refresh = vi.fn(async () => {});
    let completeRead: ((page: Page) => void) | undefined;
    let hold = false;
    let current: Page = { users: [directoryUser], next: "" };
    serve(() =>
      hold
        ? new Promise((resolve) => {
            completeRead = resolve;
          })
        : Promise.resolve(current),
    );
    vi.mocked(command).mockImplementation(() => {
      hold = true;
      return Promise.resolve(undefined);
    });
    mount(true, false, refresh, "admin", staffEntry);
    let dialog: HTMLElement;
    let opener: HTMLElement;
    if (action === "Change role") {
      opener = within(await screen.findByRole("table")).getByRole("link", {
        name: "Change role for Target Administrator",
      });
      opener.focus();
      fireEvent.click(opener);
      dialog = await screen.findByRole("dialog", { name: "Change role" });
      fireEvent.change(within(dialog).getByRole("combobox", { name: "Role" }), {
        target: { value: "owner" },
      });
      fireEvent.click(
        within(dialog).getByRole("button", {
          name: "Apply this role and revoke their sessions",
        }),
      );
    } else {
      opener = within(await screen.findByRole("table")).getByRole("link", {
        name: "Manage access for Target Administrator",
      });
      dialog = await openAccess();
      // Card #573: an inline warning confirms the command; nothing is sent
      // before it.
      fireEvent.click(within(dialog).getByRole("button", { name: action }));
      expect(command).not.toHaveBeenCalled();
      fireEvent.click(
        within(dialog).getByRole("button", {
          name:
            action === "Suspend account"
              ? "Confirm account access change"
              : "Confirm sign-out on all devices",
        }),
      );
    }
    await screen.findByText(`Target Administrator: ${message}`);
    expect(command).toHaveBeenCalledExactlyOnceWith(
      ...((action === "Change role"
        ? ["/admin/users/target-admin/role", { role: "owner" }]
        : action === "Suspend account"
          ? ["/admin/users/target-admin/suspension", { suspended: true }]
          : ["/admin/users/target-admin/sessions/revoke", {}]) as [
        string,
        unknown,
      ]),
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("heading", { name: "Staff directory" }),
    ).not.toHaveFocus();
    // The loading render precedes useResource's passive request effect.
    // Await the request itself before releasing its deliberately held response.
    await waitFor(() => {
      expect(completeRead).toBeTypeOf("function");
    });
    hold = false;
    // Later reads answer with the same refreshed identity.
    current = {
      users: [
        {
          ...directoryUser,
          role: action === "Change role" ? "owner" : directoryUser.role,
          suspended: action === "Suspend account",
        },
      ],
      next: "",
    };
    await act(async () => {
      if (!completeRead) throw new Error("Directory was not refreshed");
      completeRead(current);
      await Promise.resolve();
    });
    if (action === "Change role") {
      // The role record never becomes the directory's role filter.
      for (const path of directoryReads())
        expect(path).not.toContain("role=target-admin");
      // The role dialog closes on success; focus returns to its row.
      await waitFor(() => {
        expect(
          screen.queryByRole("dialog", { name: "Change role" }),
        ).not.toBeInTheDocument();
      });
      expect(
        within(screen.getByRole("table")).getByRole("link", {
          name: "Change role for Target Administrator",
        }),
      ).toHaveFocus();
    } else {
      // The refreshed identity keeps focus in its still-open record view.
      const open = screen.getByRole("dialog", { name: "Manage access" });
      expect(open).toBeVisible();
      await waitFor(() => {
        expect(open).toContainElement(document.activeElement as HTMLElement);
      });
    }
    expect(
      screen.getByText(`Target Administrator: ${message}`).closest(".ui-note"),
    ).toHaveAttribute("role", "status");
    // Ordinary later refreshes never steal focus or repeat a completion transition.
    const reads = directoryReads().length;
    const back = screen.getByRole("button", { name: "History back" });
    back.focus();
    act(() => {
      window.dispatchEvent(
        new CustomEvent(actionVerifiedEvent, { detail: { portal: "admin" } }),
      );
    });
    await waitFor(() => {
      expect(directoryReads().length).toBeGreaterThan(reads);
    });
    await waitFor(() => {
      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    });
    expect(back).toHaveFocus();
    expect(refresh).toHaveBeenCalledOnce();
  },
);

it.each(["absent", "unavailable"])(
  "returns completed directory action focus to the heading when the refreshed identity is %s",
  async (outcome) => {
    let done = false;
    serve(() =>
      !done
        ? Promise.resolve({ users: [directoryUser], next: "" })
        : outcome === "absent"
          ? Promise.resolve({ users: [], next: "" })
          : Promise.reject(new APIError("unavailable")),
    );
    vi.mocked(command).mockImplementation(() => {
      done = true;
      return Promise.resolve(undefined);
    });
    mount(
      true,
      false,
      vi.fn(async () => {}),
      "admin",
      staffEntry,
    );
    const dialog = await openAccess();
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Revoke all active sessions",
      }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", {
        name: "Confirm sign-out on all devices",
      }),
    );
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
      screen.queryByRole("link", {
        name: "Manage access for Target Administrator",
      }),
    ).not.toBeInTheDocument();
  },
);

it("keeps failed actions in their form without announcing completion or refreshing authority", async () => {
  const refresh = vi.fn(async () => {});
  serve(() => Promise.resolve({ users: [directoryUser], next: "" }));
  vi.mocked(command).mockRejectedValueOnce(new APIError("forbidden"));
  mount(true, false, refresh, "admin", staffEntry);
  const dialog = await openAccess();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Revoke all active sessions" }),
  );
  fireEvent.click(
    within(dialog).getByRole("button", {
      name: "Confirm sign-out on all devices",
    }),
  );
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "forbidden",
  );
  expect(
    screen.queryByText("Target Administrator: All active sessions revoked."),
  ).not.toBeInTheDocument();
  expect(refresh).not.toHaveBeenCalled();
  expect(dialog).toBeVisible();
  // The confirmation stays open, so the owner can try again in place.
  expect(
    within(dialog).getByRole("button", {
      name: "Confirm sign-out on all devices",
    }),
  ).toBeEnabled();
});

it("shows the sessions and asks before signing a person out everywhere (card #573)", async () => {
  vi.mocked(get).mockImplementation((path: string) =>
    Promise.resolve(
      path.endsWith("/sessions")
        ? {
            sessions: [
              {
                id: "s1",
                portal: "admin",
                created_at: "2026-12-01T10:00:00Z",
                last_seen_at: "2026-12-02T10:00:00Z",
                expires_at: "2026-12-30T10:00:00Z",
                current: false,
              },
            ],
          }
        : { users: [directoryUser], next: "" },
    ),
  );
  mount(
    true,
    false,
    vi.fn(async () => {}),
    "admin",
    staffEntry,
  );
  const dialog = await openAccess();
  expect(dialog).toHaveTextContent("Target Administrator · target-admin");
  expect(await within(dialog).findByText(/^Signed in /)).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    "/admin/users/target-admin/sessions",
    expect.anything(),
    "admin",
  );
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Revoke all active sessions" }),
  );
  const note = within(dialog).getByText("Confirm sign-out on all devices", {
    selector: "strong",
  });
  expect(note.closest(".ui-note")).toHaveAttribute("data-tone", "warning");
  expect(note.closest(".ui-note")).toHaveTextContent(
    "Every device signs out at once.",
  );
  // Only one confirmation at a time: the other actions wait behind it.
  expect(
    within(dialog).queryByRole("button", { name: "Suspend account" }),
  ).toBeNull();
  expect(command).not.toHaveBeenCalled();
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
    // The decision is a segmented control; the owner approves on one run.
    const approve = outcome === "empty";
    const decision = screen.getByRole("group", { name: "Decision" });
    expect(
      within(decision).getByRole("button", { name: "Reject" }),
    ).toHaveAttribute("aria-pressed", "true");
    if (approve)
      fireEvent.click(
        within(decision).getByRole("button", {
          name: "Approve after independent review",
        }),
      );
    fireEvent.change(
      screen.getByLabelText("Independent support case reference"),
      { target: { value: "case-fixture" } },
    );
    const button = screen.getByRole("button", { name: "Resolve recovery" });
    const form = button.closest("form");
    if (!form) throw new Error("Missing recovery form");
    for (const checkbox of within(form).queryAllByRole("checkbox"))
      fireEvent.click(checkbox);
    button.focus();
    fireEvent.submit(form);
    // The focus target is the heading's own focusable text.
    await waitFor(() =>
      expect(screen.getByText("Account recovery requests")).toHaveFocus(),
    );
    expect(command).toHaveBeenCalledExactlyOnceWith(
      "/admin/recoveries/recovery-one/resolve",
      { approve, case_reference: "case-fixture" },
    );
    expect(
      screen
        .getByText(
          `Recovery for target-admin ${approve ? "approved" : "rejected"}.`,
        )
        .closest(".ui-note"),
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
  // An administrator viewer: the role filter alone, with no role dialog.
  mount(false);
  await screen.findByText(/No matching identities/);
  const filters = screen.getByRole("search", { name: "Filter this list" });
  const role = within(filters).getByRole("combobox", { name: "Role" });
  expect(role).toHaveValue("administrator");
  // A select applies as soon as it changes.
  fireEvent.change(role, { target: { value: "owner" } });
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("role=owner"),
      expect.anything(),
      expect.any(String),
    );
  });
  fireEvent.click(screen.getByRole("link", { name: "Next staff" }));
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
      within(screen.getByRole("search")).getByRole("combobox", {
        name: "Role",
      }),
    ).toHaveValue("administrator");
  });
  expect(
    screen.queryByRole("button", { name: /Verify email again/ }),
  ).not.toBeInTheDocument();
});
it("keeps the role filter apart from an owner's role-change record (card #573)", async () => {
  serve(() => Promise.resolve({ users: [directoryUser], next: "" }));
  mount();
  await screen.findByRole("table");
  // The Administrator role filter is not a person: no role dialog opens.
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(
    within(screen.getByRole("table")).getByRole("link", {
      name: "Change role for Target Administrator",
    }),
  );
  await screen.findByRole("dialog", { name: "Change role" });
  // Opening the record keeps the applied filter on the directory read.
  for (const path of directoryReads())
    expect(path).toContain("role=administrator");
});
it("says when no identity matches the filters (card #573)", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  mount(
    false,
    false,
    vi.fn(async () => {}),
    "admin",
    staffEntry,
  );
  expect(
    await screen.findByRole("heading", { name: "No matching identities" }),
  ).toBeVisible();
  expect(
    screen.getByText("Adjust the search, role or account state."),
  ).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  // One page only: no pager.
  expect(
    screen.queryByRole("navigation", { name: "Directory pages" }),
  ).toBeNull();
});
it("removes stale results after a failed directory read and keeps refresh available", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  mount(
    false,
    false,
    vi.fn(async () => {}),
    "customer",
  );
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
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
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
  // Adding staff is for owners only.
  expect(
    screen.queryByRole("link", { name: "Add staff access" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Workspace")).not.toBeInTheDocument();
  // The search applies on Enter (form submit).
  fireEvent.submit(screen.getByRole("search", { name: "Filter this list" }));
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("portal_filter=booster"),
      expect.anything(),
      "admin",
    );
  });
});

it("opens a booster's access from a link that names them by ID only (#816)", async () => {
  const id = "c4e2b9d1-66a8-4b57-8f03-0e9d7a5c3b21";
  vi.mocked(get).mockImplementation(async (path) => {
    await Promise.resolve();
    return path.endsWith("/sessions")
      ? { sessions: [] }
      : {
          users: [{ ...directoryUser, id, portal: "booster", role: "booster" }],
          next: "",
        };
  });
  mount(
    false,
    false,
    undefined,
    "booster",
    `/admin/team/boosters?search=${id}&access=${id}`,
  );
  const dialog = await screen.findByRole("dialog", { name: "Manage access" });
  expect(within(dialog).getByText(/Target Administrator/)).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    `/admin/users?search=${id}&state=&role=&portal_filter=booster&after=`,
    expect.anything(),
    expect.anything(),
  );
});
it("lets an owner add booster access from the booster directory (card #573)", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  mount(
    true,
    false,
    vi.fn(async () => {}),
    "booster",
  );
  await screen.findByText(/No matching identities/);
  const add = screen.getByRole("link", { name: "Add staff access" });
  expect(add.closest("[data-edit-entry]")).not.toBeNull();
  fireEvent.click(add);
  const dialog = await screen.findByRole("dialog", {
    name: "Add a staff account",
  });
  expect(
    within(within(dialog).getByRole("group", { name: "Workspace" })).getByRole(
      "button",
      { name: "Booster workspace" },
    ),
  ).toHaveAttribute("aria-pressed", "true");
});

it("clears directory filters without crossing the selected staff audience", async () => {
  vi.mocked(get).mockResolvedValue({ users: [], next: "" });
  vi.mocked(query).mockResolvedValue({ users: [], next: "" });
  mount(false);
  await screen.findByText(/No matching identities/);
  const filters = screen.getByRole("search", { name: "Filter this list" });
  const search = within(filters).getByLabelText(
    "Search email, display name or full user ID",
  );
  fireEvent.change(search, { target: { value: "someone" } });
  fireEvent.submit(filters);
  await waitFor(() => {
    expect(query).toHaveBeenLastCalledWith(
      "/admin/users/search",
      expect.stringContaining('"search":"someone"'),
      expect.anything(),
      "admin",
    );
  });
  // Card #573: no "Clear all"; each filter is emptied in place.
  fireEvent.change(search, { target: { value: "" } });
  fireEvent.submit(filters);
  fireEvent.change(within(filters).getByRole("combobox", { name: "Role" }), {
    target: { value: "" },
  });
  fireEvent.change(
    within(filters).getByRole("combobox", { name: "Account state" }),
    { target: { value: "" } },
  );
  expect(search).toHaveValue("");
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
  // Card #573: the phone view stacks the same cells, each with its label
  // (R-091), instead of a separate card list.
  for (const row of [buyer, browser]) {
    expect(row.querySelector('td[data-label="Paid orders"]')).not.toBeNull();
    expect(
      row.querySelector('td[data-label="Last paid order"]'),
    ).not.toBeNull();
  }
  expect(
    browser.querySelector('td[data-label="Last paid order"]'),
  ).toHaveTextContent("—");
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
