import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { post, sessionSchema } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { balanceSchema, withdrawalSchema } from "./model";
import PersonWallet from "./person";
import { WithdrawalQueue } from "./finance";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

const person = {
  id: "customer",
  portal: "customer",
  display_name: "Aria",
  email: "aria@example.invalid",
};
const balance = balanceSchema.parse({
  available_minor: "8000",
  held_minor: "1500",
  promo_available_minor: "500",
  frozen: false,
  eligible_promo_by_category: { shop: "500", accounts: "500", boosting: "0" },
});
function mount(kind: "person" | "queue", owner = true, selected = false) {
  const session = sessionSchema.parse({
    user: {
      id: "staff",
      portal: "admin",
      email: "staff@example.invalid",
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
        kind === "person"
          ? "/admin/finance/wallets/customer"
          : `/admin/finance?view=withdrawals${selected ? "&withdrawal=request" : ""}`,
      ]}
    >
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <Routes>
          <Route path="/admin/finance/wallets/:id" element={<PersonWallet />} />
          <Route path="/admin/finance" element={<WithdrawalQueue />} />
        </Routes>
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
}
function personResource() {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/activity?after=")
      ? { entries: [], next: "" }
      : {
          person,
          balance,
          grants: [],
          withdrawals: [],
          activity: { entries: [], next: "" },
        },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
}
it("retains a grant draft and recovers an uncertain submission with the same immutable request", async () => {
  personResource();
  vi.mocked(post).mockRejectedValue(new Error("Response interrupted"));
  mount("person");
  const trigger = screen.getByRole("button", {
    name: "Grant spending credit",
  });
  trigger.focus();
  fireEvent.click(trigger);
  fireEvent.change(
    screen.getByLabelText("Shared spending-credit amount (USD)"),
    { target: { value: "5" } },
  );
  fireEvent.click(screen.getByLabelText("Shop"));
  fireEvent.change(screen.getByLabelText("Internal reason"), {
    target: { value: "Reviewed goodwill adjustment" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Close Grant spending credit" }),
  );
  expect(trigger).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  expect(
    screen.getByLabelText("Shared spending-credit amount (USD)"),
  ).toHaveValue("5");
  expect(screen.getByLabelText("Shop")).toBeChecked();
  expect(screen.getByLabelText("Internal reason")).toHaveValue(
    "Reviewed goodwill adjustment",
  );
  expect(
    screen.getByRole("button", { name: "Confirm spending credit" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I reviewed Aria, USD 5.00/));
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm spending credit" }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Check the saved credit request" }),
    ).toBeEnabled(),
  );
  expect(post).toHaveBeenCalledTimes(1);
  const first = vi.mocked(post).mock.calls[0]?.[1];
  fireEvent.click(
    screen.getByRole("button", { name: "Close Grant spending credit" }),
  );
  fireEvent.click(trigger);
  expect(
    screen.getByLabelText("Shared spending-credit amount (USD)"),
  ).toBeDisabled();
  expect(screen.getByLabelText("Internal reason")).toHaveValue(
    "Reviewed goodwill adjustment",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Check the saved credit request" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(first);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Check the saved credit request" }),
    ).toBeEnabled(),
  );
});

it("does not expose owner grant controls to other staff while preserving wallet source links", () => {
  personResource();
  mount("person", false);
  expect(
    screen.queryByRole("button", { name: "Grant spending credit" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Withdrawal history" }),
  ).toHaveAttribute(
    "href",
    "/admin/finance?view=withdrawals&portal=customer&user_id=customer",
  );
  expect(screen.getByRole("link", { name: "Orders" })).toHaveAttribute(
    "href",
    "/admin/orders?customer=customer",
  );
});

it("opens a selected staff request and retains the unsent failure decision across close and reopen", () => {
  const request = withdrawalSchema.parse({
    id: "request",
    request_key: "key",
    user_id: person.id,
    person,
    amount_minor: "1500",
    state: "pending",
    currency: "USDT",
    network: "BSC",
    address: "0x" + "ab".repeat(20),
    created_at: "2026-11-03T10:00:00Z",
  });
  vi.mocked(useResource).mockReturnValue({
    data: { withdrawals: [request], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  mount("queue", true, true);
  expect(
    screen.getByRole("heading", { name: "Review USD 15.00 withdrawal" }),
  ).toHaveFocus();
  expect(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  ).toBeVisible();
  expect(screen.getByText("15.00 USDT").closest("p")).toHaveTextContent(
    "15.00 USDT · BNB Smart Chain · USD 15.00 cash held",
  );
  expect(screen.queryByText(request.address)).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Fail and release hold" }),
  );
  fireEvent.change(screen.getByLabelText("Reason shown to the wallet holder"), {
    target: { value: "The receiving address must be checked." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Close Review USD 15.00 withdrawal" }),
  );
  expect(
    screen.getByRole("button", { name: "Review withdrawal" }),
  ).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Review withdrawal" }));
  expect(
    screen.getByLabelText("Reason shown to the wallet holder"),
  ).toHaveValue("The receiving address must be checked.");
  expect(screen.getByText(/Confirm only if no funds were sent/)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Confirm failure and release" }),
  ).toBeVisible();
});
