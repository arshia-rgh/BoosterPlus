import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  APIError,
  get,
  post,
  sessionSchema,
  userSchema,
} from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { PortalRoutingProvider } from "../portal-router";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import Directory from "./directory";
import AddStaffDialog from "./staff-invitation";
import { ChangeRoleDialog } from "./user-controls";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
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
const origins = {
  customer: "https://playora.example",
  admin: "https://admin.playora.example",
  booster: "https://pro.playora.example",
};
function account(portal: "admin" | "booster" | "customer") {
  return userSchema.parse({
    id: `separate-${portal}-id`,
    portal,
    email: "same@example.test",
    display_name: "New staff",
    staff_alias: "",
    role: portal === "admin" ? "administrator" : portal,
    suspended: false,
    mfa_enabled: false,
    notify_updates: true,
  });
}
function open(portal: "admin" | "booster") {
  const refresh = vi.fn();
  render(
    <MemoryRouter initialEntries={["/customers"]}>
      <PortalRoutingProvider routing={{ portal: "admin", origins }}>
        {/* Opened from the other workspace's page, so the choice is made here. */}
        <AddStaffDialog
          workspace={portal === "admin" ? "booster" : "admin"}
          onClose={vi.fn()}
          refresh={refresh}
        />
      </PortalRoutingProvider>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Staff email address"), {
    target: { value: "same@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Display name (optional)"), {
    target: { value: "New staff" },
  });
  const workspace = screen.getByRole("group", { name: "Workspace" });
  const choice = within(workspace).getByRole("button", {
    name: portal === "admin" ? "Admin workspace" : "Booster workspace",
  });
  expect(choice).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(choice);
  expect(choice).toHaveAttribute("aria-pressed", "true");
  // The role note follows the chosen workspace (engineer review, round 1).
  expect(
    screen.getByText(
      portal === "admin"
        ? "Administrators receive admin workspace access. This does not grant the owner role."
        : "Boosters receive booster workspace access. This does not grant admin access.",
    ),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("checkbox", {
      name: "Create this independent staff account",
    }),
  );
  const form = screen
    .getByRole("button", { name: "Create staff access" })
    .closest("form");
  if (!form) throw new Error("Staff access form missing");
  fireEvent.submit(form);
  return refresh;
}
it.each(["admin", "booster"] as const)(
  "creates separate %s access without sending an email",
  async (portal) => {
    vi.mocked(post).mockResolvedValue(account(portal));
    const refresh = open(portal);
    await screen.findByText(
      "Staff access created. No invitation email was sent.",
    );
    expect(post).toHaveBeenCalledExactlyOnceWith(
      "/admin/staff/invitations",
      {
        email: "same@example.test",
        portal,
        role: portal === "admin" ? "administrator" : "booster",
        display_name: "New staff",
      },
      userSchema,
    );
    expect(refresh).toHaveBeenCalledOnce();
    expect(
      screen.getByText(
        portal === "admin"
          ? "Admin account ready for first sign-in"
          : "Booster account ready for first sign-in",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", {
        name: /^Open the sign-in page\s*\(opens in a new tab\)$/,
      }),
    ).toHaveAttribute(
      "href",
      portal === "admin" ? "/login" : `${origins.booster}/login`,
    );
  },
);
it("tells the owner before creating that a verification may be asked for", () => {
  render(
    <MemoryRouter>
      <AddStaffDialog workspace="admin" onClose={vi.fn()} refresh={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.getByText(/a dialog asks for/)).toBeVisible();
  expect(
    within(screen.getByRole("group", { name: "Workspace" })).getByRole(
      "button",
      { name: "Admin workspace" },
    ),
  ).toHaveAttribute("aria-pressed", "true");
});
it("rejects a response for another realm without showing successful access", async () => {
  vi.mocked(post).mockResolvedValue(account("customer"));
  const refresh = open("booster");
  await screen.findByRole("alert");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "did not match this invitation",
  );
  expect(refresh).not.toHaveBeenCalled();
  expect(
    screen.queryByText("Staff access created. No invitation email was sent."),
  ).not.toBeInTheDocument();
});
it("keeps a failed sensitive action inside admin verification", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(
      new APIError("Verify your identity before this sensitive action."),
      { code: "recent_auth_required", status: 403 },
    ),
  );
  const refresh = open("admin");
  await screen.findByRole("alert");
  expect(refresh).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Verify to continue here" }),
  ).toBeVisible();
  await waitFor(() => {
    expect(
      screen.getByRole("button", {
        name: "Create staff access",
      }),
    ).toBeEnabled();
  });
});

function directory(
  audience: "customer" | "booster" | "admin",
  entry: string,
  person: ReturnType<typeof account>,
  owner = true,
) {
  document.body.dataset.portal = "admin";
  vi.mocked(get).mockResolvedValue({ users: [person], next: "" });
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
    <MemoryRouter initialEntries={[entry]}>
      <AuthorizedIdentity.Provider
        value={{ session, refresh: vi.fn(async () => {}) }}
      >
        <PageTitleProvider>
          <PageHeader title="Team" afterSlot />
          <Directory audience={audience} />
        </PageTitleProvider>
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
}
// Card #573: the role change is a Staff-directory dialog for owners; the
// customer and booster directories never offer it, even from a crafted link.
it.each([
  ["customer", "/admin/customers?change-role=separate-customer-id"],
  ["booster", "/admin/team/boosters?change-role=separate-booster-id"],
] as const)(
  "does not offer cross-realm role conversion for a %s identity",
  async (portal, entry) => {
    directory(portal, entry, account(portal));
    const table = await screen.findByRole("table");
    expect(within(table).getByText("New staff")).toBeVisible();
    expect(
      within(table).queryByRole("link", { name: /Change role/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Role" }),
    ).not.toBeInTheDocument();
  },
);
it("does not offer a role change to an administrator viewer", async () => {
  directory(
    "admin",
    "/admin/team/staff?change-role=separate-admin-id",
    account("admin"),
    false,
  );
  const table = await screen.findByRole("table");
  expect(within(table).getByText("New staff")).toBeVisible();
  expect(
    within(table).queryByRole("link", { name: /Change role/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
it("limits owner role changes to admin identities", () => {
  render(
    <MemoryRouter>
      <ChangeRoleDialog
        user={account("admin")}
        missing="Missing"
        onClose={vi.fn()}
        refresh={() => Promise.resolve()}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText(/New staff/)).toBeVisible();
  expect(screen.getByRole("combobox", { name: "Role" })).toHaveValue(
    "administrator",
  );
  expect(
    screen.getAllByRole("option").map((item) => item.getAttribute("value")),
  ).toEqual(["administrator", "owner"]);
});
