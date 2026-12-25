import {
  act,
  fireEvent,
  within,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { APIError, get, post, sessionSchema } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { balanceSchema, withdrawalSchema } from "./model";
import PersonWallet from "./person";
import { WithdrawalQueue } from "./finance-withdrawals";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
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
function mount(
  kind: "person" | "queue",
  owner = true,
  selected = false,
  capabilities = owner ? ["admin", "owner"] : ["admin"],
) {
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
    capabilities,
    terms_version: "test",
    terms_url: "/terms",
  });
  const tree = () => (
    <MemoryRouter
      initialEntries={[
        kind === "person"
          ? "/admin/finance/wallets/customer"
          : `/admin/finance/withdrawals${selected ? "?withdrawal=request" : ""}`,
      ]}
    >
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <Routes>
          <Route path="/admin/finance/wallets/:id" element={<PersonWallet />} />
          <Route
            path="/admin/finance/withdrawals"
            element={<WithdrawalQueue />}
          />
        </Routes>
      </AuthorizedIdentity.Provider>
    </MemoryRouter>
  );
  // Fresh elements each time, so a rerender reaches the page with new data.
  const { rerender } = render(tree());
  return () => {
    rerender(tree());
  };
}
function personResource(portal = person.portal) {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("activity?")
      ? { entries: [], next: "" }
      : {
          person: { ...person, portal },
          balance,
          grants: [],
          withdrawals: [],
          refunds: [],
          activity: { entries: [], next: "" },
        },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
}
// The activity list used to arrive above the grants card and push it down.
it("shows the grants card once the activity has answered", () => {
  personResource();
  const ready = vi.mocked(useResource).getMockImplementation();
  let waiting = true;
  vi.mocked(useResource).mockImplementation((path, ...rest) => {
    const resource = ready?.(path, ...rest);
    if (!resource) throw new Error("no resource");
    return waiting && path.includes("activity?")
      ? { ...resource, data: null, loading: true }
      : resource;
  });
  const update = mount("person");
  const grants = () =>
    screen.queryByRole("region", { name: "Spending credit grants" });
  expect(grants()).toBeNull();
  waiting = false;
  update();
  expect(grants()).toBeVisible();
  // A later page or refresh keeps it.
  waiting = true;
  update();
  expect(grants()).toBeVisible();
});
it("links the wallet header to the person's access record (D17)", () => {
  personResource();
  mount("person", false);
  expect(screen.getByRole("link", { name: "Manage access" })).toHaveAttribute(
    "href",
    "/admin/customers/customer?access=customer",
  );
});
it("sends a booster's Manage access to the Boosters directory", () => {
  personResource("booster");
  mount("person", false);
  expect(screen.getByRole("link", { name: "Manage access" })).toHaveAttribute(
    "href",
    "/admin/team/boosters?search=customer&access=customer",
  );
});
it("offers no Manage access without the access permission", () => {
  personResource();
  mount("person", false, false, []);
  expect(screen.queryByRole("link", { name: "Manage access" })).toBeNull();
});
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
  // Unticked, the button names the box and sends nothing (DESIGN §6.9).
  const consent = screen.getByLabelText(/I reviewed Aria, USD 5.00/);
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm spending credit" }),
  );
  await waitFor(() => {
    expect(consent).toHaveFocus();
  });
  expect(consent).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(consent);
  expect(screen.queryByText("Tick this box to continue.")).toBeNull();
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

function openGrant() {
  personResource();
  mount("person");
  fireEvent.click(
    screen.getByRole("button", { name: "Grant spending credit" }),
  );
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  return screen.getByRole("button", { name: "Confirm spending credit" });
}
it("moves focus to each wrong grant field in turn without submitting", async () => {
  const confirm = openGrant();
  fireEvent.click(confirm);
  const amount = screen.getByLabelText("Shared spending-credit amount (USD)");
  await waitFor(() => {
    expect(amount).toHaveFocus();
  });
  expect(amount).toHaveAttribute("aria-invalid", "true");
  expect(
    screen.getByText("Enter a USD amount above 0, such as 12.50."),
  ).toBeInTheDocument();
  expect(screen.getByText("Choose at least one category.")).toBeInTheDocument();
  expect(
    screen.getByText("This reason is too short. Enter at least 10 characters."),
  ).toBeInTheDocument();

  fireEvent.change(amount, { target: { value: "5" } });
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(
      screen.getByRole("group", { name: "Eligible categories" }),
    ).toHaveFocus();
  });
  expect(
    screen.getByRole("group", { name: "Eligible categories" }),
  ).toHaveAccessibleDescription("Choose at least one category.");

  fireEvent.click(screen.getByLabelText("Shop"));
  expect(screen.queryByText("Choose at least one category.")).toBeNull();
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  fireEvent.change(screen.getByLabelText("Internal reason"), {
    target: { value: "too short" },
  });
  fireEvent.click(confirm);
  const reason = screen.getByLabelText("Internal reason");
  await waitFor(() => {
    expect(reason).toHaveFocus();
  });
  expect(reason).toHaveAttribute("aria-invalid", "true");
  expect(reason).toHaveAccessibleDescription(
    /This reason is recorded for staff\. This reason is too short\. Enter at least 10 characters\./,
  );
  expect(post).not.toHaveBeenCalled();

  fireEvent.change(reason, { target: { value: "Reviewed goodwill credit" } });
  expect(reason).not.toHaveAttribute("aria-invalid");
});
it("keeps a grant rejection beside the confirm action", async () => {
  vi.mocked(post).mockRejectedValue(
    new APIError("This customer is suspended."),
  );
  const confirm = openGrant();
  fireEvent.change(
    screen.getByLabelText("Shared spending-credit amount (USD)"),
    { target: { value: "5" } },
  );
  fireEvent.click(screen.getByLabelText("Shop"));
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  fireEvent.change(screen.getByLabelText("Internal reason"), {
    target: { value: "Reviewed goodwill credit" },
  });
  fireEvent.click(confirm);
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("This customer is suspended.");
  expect(
    alert.compareDocumentPosition(screen.getByLabelText("Internal reason")) &
      Node.DOCUMENT_POSITION_PRECEDING,
  ).toBeTruthy();
  // The rejection sits just before the Cancel and Confirm row.
  expect(alert.parentElement?.nextElementSibling).toContainElement(confirm);
  await waitFor(() => {
    expect(alert.parentElement).toHaveFocus();
  });
});

it("keeps focus in a field the server rejected while it is corrected", async () => {
  const rejection = new APIError("Check the highlighted fields.");
  rejection.status = 422;
  rejection.issues = [{ path: "reason", message: "Describe the reason." }];
  vi.mocked(post).mockRejectedValue(rejection);
  const confirm = openGrant();
  fireEvent.change(
    screen.getByLabelText("Shared spending-credit amount (USD)"),
    { target: { value: "5" } },
  );
  fireEvent.click(screen.getByLabelText("Shop"));
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  const reason = screen.getByLabelText("Internal reason");
  fireEvent.change(reason, { target: { value: "Reviewed goodwill credit" } });
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(reason).toHaveFocus();
  });
  fireEvent.change(reason, { target: { value: "Reviewed goodwill credits" } });
  expect(reason).not.toHaveAttribute("aria-invalid");
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  expect(reason).toHaveFocus();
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
    "/admin/finance/withdrawals?portal=customer&state=all&user_id=customer",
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
  // #570: the review is a card below the queue (board), not a dialog.
  const review = screen.getByRole("region", {
    name: "Review USD 15.00 withdrawal",
  });
  expect(
    within(review).getByRole("button", { name: "Claim for manual transfer" }),
  ).toBeVisible();
  expect(within(review).getByText("USDT 15.00")).toBeVisible();
  // Q4: the receiving address is for the staff member who claimed it.
  expect(screen.queryByText(request.address)).not.toBeInTheDocument();
  fireEvent.click(
    within(review).getByRole("button", { name: "Fail and release hold" }),
  );
  fireEvent.change(
    within(review).getByLabelText("Reason shown to the wallet holder"),
    { target: { value: "The receiving address must be checked." } },
  );
  fireEvent.click(within(review).getByRole("button", { name: "Back" }));
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    within(review).getByRole("button", { name: "Fail and release hold" }),
  );
  expect(
    within(review).getByLabelText("Reason shown to the wallet holder"),
  ).toHaveValue("The receiving address must be checked.");
  expect(
    within(review).getByRole("button", { name: "Confirm failure and release" }),
  ).toBeVisible();
});

// #865: the pressed button was replaced by a disabled "Saving…" one, which
// dropped keyboard focus and changed its width.
it("keeps the pressed claim button in place while it saves", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      withdrawals: [
        withdrawalSchema.parse({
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
        }),
      ],
      next: "",
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(post).mockReturnValue(new Promise(() => {}));
  mount("queue", true, true);
  const claim = screen.getByRole("button", {
    name: "Claim for manual transfer",
  });
  claim.focus();
  fireEvent.click(claim);
  fireEvent.click(claim);
  expect(screen.getByRole("button", { name: "Saving…" })).toBe(claim);
  expect(claim).toHaveFocus();
  expect(post).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole("button", { name: "Fail and release hold" }),
  ).toBeDisabled();
});

// #570 round 1: a refreshed request clears the "changed" warning, so staff
// see its current facts and actions without reselecting the row.
it("shows the refreshed request after another staff member changed it", async () => {
  const pending = withdrawalSchema.parse({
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
  const queue = (item: typeof pending) => ({
    data: { withdrawals: [item], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue(pending));
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("Changed."), { code: "payment_conflict" }),
  );
  const refresh = mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  expect(await screen.findByText(/This request changed/)).toBeVisible();
  // The reload returns the request as another staff member left it.
  vi.mocked(useResource).mockReturnValue(
    queue({ ...pending, state: "failed", reason: "Checked elsewhere." }),
  );
  refresh();
  expect(screen.queryByText(/This request changed/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Claim for manual transfer" }),
  ).not.toBeInTheDocument();
});

// #570 round 2: a claimed request the status filter now hides is re-read by
// Refresh, so a conflict on it does not leave the review stuck.
it("re-reads a pinned request when staff refresh after a conflict", async () => {
  const pending = withdrawalSchema.parse({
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
  const queue = (items: (typeof pending)[]) => ({
    data: { withdrawals: items, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue([pending]));
  vi.mocked(post).mockImplementationOnce(() => {
    // Claimed: the default "Awaiting staff" filter no longer lists it.
    vi.mocked(useResource).mockReturnValue(queue([]));
    return Promise.resolve({
      ...pending,
      state: "processing",
      claimed_by: "staff",
    });
  });
  mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  // While it saves, the claim button is only renamed: wait for the claimed view.
  expect(
    await screen.findByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Fail and release hold" }),
  );
  fireEvent.change(screen.getByLabelText("Reason shown to the wallet holder"), {
    target: { value: "The receiving address must be checked." },
  });
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Changed."), { code: "payment_conflict" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm failure and release" }),
  );
  expect(await screen.findByText(/This request changed/)).toBeVisible();
  vi.mocked(get).mockResolvedValueOnce({
    withdrawals: [
      { ...pending, state: "failed", reason: "Released elsewhere." },
    ],
    next: "",
  });
  fireEvent.click(
    within(
      screen.getByRole("region", { name: "Review USD 15.00 withdrawal" }),
    ).getByRole("button", { name: "Refresh withdrawal queue" }),
  );
  await waitFor(() => {
    expect(screen.queryByText(/This request changed/)).not.toBeInTheDocument();
  });
  expect(await screen.findByText("Released elsewhere.")).toBeVisible();
  expect(vi.mocked(get).mock.calls[0]?.[0]).toContain("withdrawal=request");
});

it("re-reads a pinned request from the toolbar refresh too (#570 engineer round 5)", async () => {
  const pending = withdrawalSchema.parse({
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
  const queue = (items: (typeof pending)[]) => ({
    data: { withdrawals: items, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue([pending]));
  vi.mocked(post).mockImplementationOnce(() => {
    // Claimed: the default "Awaiting staff" filter no longer lists it.
    vi.mocked(useResource).mockReturnValue(queue([]));
    return Promise.resolve({
      ...pending,
      state: "processing",
      claimed_by: "staff",
    });
  });
  mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  expect(
    await screen.findByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  vi.mocked(get).mockResolvedValueOnce({ withdrawals: [pending], next: "" });
  const review = screen.getByRole("region", {
    name: "Review USD 15.00 withdrawal",
  });
  const toolbar = screen
    .getAllByRole("button", { name: "Refresh withdrawal queue" })
    .find((button) => !review.contains(button));
  if (!toolbar) throw new Error("missing toolbar refresh");
  fireEvent.click(toolbar);
  await waitFor(() => {
    expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
      "withdrawal=request",
    );
  });
});

it("drops the claimer's view when a refresh finds the request taken over (#570 security round 4)", async () => {
  const address = "0x" + "ab".repeat(20);
  const pending = withdrawalSchema.parse({
    id: "request",
    request_key: "key",
    user_id: person.id,
    person,
    amount_minor: "1500",
    state: "pending",
    currency: "USDT",
    network: "BSC",
    address,
    created_at: "2026-11-03T10:00:00Z",
  });
  const claimed = { ...pending, state: "processing", claimed_by: "staff" };
  const queue = (items: (typeof pending)[]) => ({
    data: { withdrawals: items, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue([pending]));
  vi.mocked(post).mockImplementationOnce(() => {
    // "Assigned to me" still lists the claimed request.
    vi.mocked(useResource).mockReturnValue(
      queue([withdrawalSchema.parse(claimed)]),
    );
    return Promise.resolve(claimed);
  });
  mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  expect(
    await screen.findByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  // Another staff member takes it over: the list no longer has it, and the
  // server's answer for this staff member carries no address.
  vi.mocked(useResource).mockReturnValue(queue([]));
  vi.mocked(get).mockResolvedValueOnce({
    withdrawals: [{ ...claimed, claimed_by: "other", address: "" }],
    next: "",
  });
  const review = screen.getByRole("region", {
    name: "Review USD 15.00 withdrawal",
  });
  const toolbar = screen
    .getAllByRole("button", { name: "Refresh withdrawal queue" })
    .find((button) => !review.contains(button));
  if (!toolbar) throw new Error("missing toolbar refresh");
  fireEvent.click(toolbar);
  await waitFor(() => {
    expect(
      screen.queryByRole("button", { name: "Record completed transfer" }),
    ).not.toBeInTheDocument();
  });
  expect(
    await screen.findByRole("button", { name: "Review owner takeover" }),
  ).toBeVisible();
  expect(screen.queryByText(address)).not.toBeInTheDocument();
});

it("keeps a pinned review open with its error after a failed decision (#570 security round 5)", async () => {
  const pending = withdrawalSchema.parse({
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
  const claimed = { ...pending, state: "processing", claimed_by: "staff" };
  const queue = (items: (typeof pending)[]) => ({
    data: { withdrawals: items, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue([pending]));
  vi.mocked(post).mockImplementationOnce(() => {
    // Claimed: the default "Awaiting staff" filter no longer lists it.
    vi.mocked(useResource).mockReturnValue(queue([]));
    return Promise.resolve(claimed);
  });
  mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  expect(
    await screen.findByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Fail and release hold" }),
  );
  fireEvent.change(screen.getByLabelText("Reason shown to the wallet holder"), {
    target: { value: "The receiving address must be checked." },
  });
  // The re-read answers later, as over a network: the review must not
  // close (and lose its error) while it is in flight.
  let answer: (value: unknown) => void = () => undefined;
  vi.mocked(get).mockReturnValueOnce(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  vi.mocked(post).mockRejectedValueOnce(
    new APIError("Withdrawal decisions are unavailable."),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm failure and release" }),
  );
  expect(
    await screen.findByText("Withdrawal decisions are unavailable."),
  ).toBeVisible();
  await waitFor(() => {
    expect(vi.mocked(get)).toHaveBeenCalled();
  });
  expect(
    screen.getByRole("region", { name: "Review USD 15.00 withdrawal" }),
  ).toBeVisible();
  await act(async () => {
    answer({ withdrawals: [claimed], next: "" });
    await Promise.resolve();
  });
  expect(
    screen.getByText("Withdrawal decisions are unavailable."),
  ).toBeVisible();
});

it("re-reads a taken-over request after a stale-factor answer without keeping the claimer view (#570 security round 6)", async () => {
  const address = "0x" + "ab".repeat(20);
  const pending = withdrawalSchema.parse({
    id: "request",
    request_key: "key",
    user_id: person.id,
    person,
    amount_minor: "1500",
    state: "pending",
    currency: "USDT",
    network: "BSC",
    address,
    created_at: "2026-11-03T10:00:00Z",
  });
  const claimed = { ...pending, state: "processing", claimed_by: "staff" };
  const queue = (items: (typeof pending)[]) => ({
    data: { withdrawals: items, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue([pending]));
  vi.mocked(post).mockImplementationOnce(() => {
    vi.mocked(useResource).mockReturnValue(queue([]));
    return Promise.resolve(claimed);
  });
  mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  expect(
    await screen.findByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Fail and release hold" }),
  );
  fireEvent.change(screen.getByLabelText("Reason shown to the wallet holder"), {
    target: { value: "The receiving address must be checked." },
  });
  // The factor is stale, so the server answers that before it would report
  // the takeover; the re-read then shows another staff member holds it.
  vi.mocked(get).mockResolvedValueOnce({
    withdrawals: [{ ...claimed, claimed_by: "other", address: "" }],
    next: "",
  });
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Confirm it's you to continue."), {
      code: "recent_auth_required",
      status: 403,
    }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm failure and release" }),
  );
  await waitFor(() => {
    expect(screen.queryByText(address)).not.toBeInTheDocument();
  });
  expect(
    screen.queryByRole("button", { name: "Fail and release hold" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Record completed transfer" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: "Review USD 15.00 withdrawal" }),
  ).toBeVisible();
});

it("applies only the newest re-read when Refresh is pressed twice (#570 engineer round 6)", async () => {
  const address = "0x" + "ab".repeat(20);
  const pending = withdrawalSchema.parse({
    id: "request",
    request_key: "key",
    user_id: person.id,
    person,
    amount_minor: "1500",
    state: "pending",
    currency: "USDT",
    network: "BSC",
    address,
    created_at: "2026-11-03T10:00:00Z",
  });
  const claimed = { ...pending, state: "processing", claimed_by: "staff" };
  const queue = (items: (typeof pending)[]) => ({
    data: { withdrawals: items, next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(useResource).mockReturnValue(queue([pending]));
  vi.mocked(post).mockImplementationOnce(() => {
    vi.mocked(useResource).mockReturnValue(queue([]));
    return Promise.resolve(claimed);
  });
  mount("queue", true, true);
  fireEvent.click(
    screen.getByRole("button", { name: "Claim for manual transfer" }),
  );
  expect(
    await screen.findByRole("button", { name: "Record completed transfer" }),
  ).toBeVisible();
  const answers: ((value: unknown) => void)[] = [];
  // Twice, for the two presses; clearAllMocks would not drop a lasting one.
  vi.mocked(get).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answers.push(resolve);
      }),
  );
  vi.mocked(get).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answers.push(resolve);
      }),
  );
  const toolbar = () => {
    const button = screen
      .getAllByRole("button", { name: "Refresh withdrawal queue" })
      .at(0);
    if (!button) throw new Error("missing toolbar refresh");
    return button;
  };
  fireEvent.click(toolbar());
  fireEvent.click(toolbar());
  expect(answers).toHaveLength(2);
  // The newer read sees the takeover; the older one, made before it, lands last.
  await act(async () => {
    answers[1]?.({
      withdrawals: [{ ...claimed, claimed_by: "other", address: "" }],
      next: "",
    });
    await Promise.resolve();
  });
  await act(async () => {
    answers[0]?.({ withdrawals: [claimed], next: "" });
    await Promise.resolve();
  });
  expect(screen.queryByText(address)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Record completed transfer" }),
  ).not.toBeInTheDocument();
});
