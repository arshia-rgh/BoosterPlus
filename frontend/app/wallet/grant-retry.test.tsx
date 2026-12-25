import { movesMoney } from "../../tests/another-person";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { APIError, post, sessionSchema } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { balanceSchema } from "./model";
import PersonWallet from "./person";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
});

const session = sessionSchema.parse({
  user: {
    id: "staff",
    portal: "admin",
    email: "staff@example.invalid",
    display_name: "Staff",
    staff_alias: "Guide",
    role: "owner",
    suspended: false,
    mfa_enabled: true,
    notify_updates: true,
  },
  portal: "admin",
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["admin", "owner"],
  terms_version: "test",
  terms_url: "/terms",
});
function open() {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("activity?")
      ? { entries: [], next: "" }
      : {
          person: {
            id: "customer",
            portal: "customer",
            display_name: "Aria",
            email: "aria@example.invalid",
          },
          balance: balanceSchema.parse({
            available_minor: "8000",
            held_minor: "0",
            promo_available_minor: "0",
            frozen: false,
            eligible_promo_by_category: {
              shop: "0",
              accounts: "0",
              boosting: "0",
            },
          }),
          grants: [],
          withdrawals: [],
          refunds: [],
          activity: { entries: [], next: "" },
        },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  const page = render(
    <MemoryRouter initialEntries={["/admin/finance/wallets/customer"]}>
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <Routes>
          <Route path="/admin/finance/wallets/:id" element={<PersonWallet />} />
        </Routes>
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
  expect(movesMoney()).toBe(true);
  fireEvent.click(
    screen.getByRole("button", { name: "Grant spending credit" }),
  );
  return page;
}
const amount = () =>
  screen.getByLabelText("Shared spending-credit amount (USD)");
const confirm = "Confirm spending credit";
const check = "Check the saved credit request";
function fill() {
  fireEvent.change(amount(), { target: { value: "5" } });
  fireEvent.click(screen.getByLabelText("Shop"));
  fireEvent.change(screen.getByLabelText("Internal reason"), {
    target: { value: "Reviewed goodwill credit" },
  });
}
/** Sends the form and waits for the answer. */
async function send(button: string, failure: Error) {
  const calls = vi.mocked(post).mock.calls.length;
  vi.mocked(post).mockRejectedValueOnce(failure);
  const consent = screen.getByLabelText<HTMLInputElement>(/I reviewed Aria/);
  if (!consent.checked) fireEvent.click(consent);
  fireEvent.click(screen.getByRole("button", { name: button }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(calls + 1);
  });
  await waitFor(() => {
    expect(consent).toBeEnabled();
  });
  return vi.mocked(post).mock.calls.at(calls)?.[1] as Record<string, unknown>;
}
function refusal(status: number, code: string) {
  const error = new APIError("Refused.");
  error.status = status;
  error.code = code;
  return error;
}
const interrupted = () => new Error("Response interrupted");

// None of these answers says whether the interrupted grant was recorded.
it.each([
  [401, "sign_in_required"],
  [403, "permission_denied"],
  [403, "staff_access_required"],
  [403, "mfa_required"],
  [403, "recent_auth_required"],
  [429, "rate_limited"],
  [409, "identity_conflict"],
  [409, "payment_conflict"],
  [404, "not_found"],
  [400, ""],
  [0, "verification_cancelled"],
  [503, "unavailable"],
])(
  "keeps an interrupted grant's request when its check is refused with %i %s (#848)",
  async (status, code) => {
    const page = open();
    fill();
    const first = await send(confirm, interrupted());
    expect(await send(check, refusal(status, code))).toEqual(first);
    expect(amount()).toBeDisabled();
    // Signing in again opens a fresh page, which still holds the request.
    page.unmount();
    open();
    expect(amount()).toBeDisabled();
    expect(await send(check, interrupted())).toEqual(first);
  },
);

it("does not say whether credit was added when something changed (#859)", async () => {
  open();
  fill();
  await send(confirm, interrupted());
  await send(check, refusal(409, "payment_conflict"));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Something changed since you opened this form. Check this customer's wallet activity before you send another credit.",
  );
});

it("frees the form when the server shows the interrupted grant was not recorded (#848)", async () => {
  open();
  fill();
  const first = await send(confirm, interrupted());
  await send(check, refusal(422, "payment_invalid"));
  expect(amount()).toBeEnabled();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "This credit was not added. Check the details and make sure the customer's account is active, then try again.",
  );
  fireEvent.change(amount(), { target: { value: "7" } });
  const next = await send(confirm, interrupted());
  expect(next.amount_minor).toBe("700");
  expect(next.request_key).not.toBe(first.request_key);
});

it.each([
  [401, "sign_in_required"],
  [403, "permission_denied"],
  [403, "staff_access_required"],
  [429, "rate_limited"],
  [409, "identity_conflict"],
  [409, "payment_conflict"],
  [404, "not_found"],
  [422, "payment_invalid"],
  [0, "verification_cancelled"],
])(
  "lets the owner correct a grant refused at its first send with %i %s (#848)",
  async (status, code) => {
    open();
    fill();
    await send(confirm, refusal(status, code));
    expect(amount()).toBeEnabled();
    fireEvent.change(amount(), { target: { value: "7" } });
    expect((await send(confirm, interrupted())).amount_minor).toBe("700");
  },
);

it("leaves a newer saved grant alone when an old one answers late (#862)", async () => {
  const page = open();
  fill();
  let answer: (error: Error) => void = () => {};
  vi.mocked(post).mockReturnValueOnce(
    new Promise((_, reject) => {
      answer = reject;
    }),
  );
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  fireEvent.click(screen.getByRole("button", { name: confirm }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  // Staff leave while it is being sent, come back and settle it, and a new
  // grant is then interrupted.
  page.unmount();
  const back = open();
  await send(check, refusal(422, "payment_invalid"));
  fireEvent.change(amount(), { target: { value: "7" } });
  const newer = await send(confirm, interrupted());
  await act(async () => {
    answer(refusal(422, "payment_invalid"));
    await Promise.resolve();
  });
  back.unmount();
  open();
  expect(amount()).toBeDisabled();
  expect(await send(check, interrupted())).toEqual(newer);
});

it("forgets a finished grant, so a reload starts a new one (#862)", async () => {
  const page = open();
  fill();
  fireEvent.click(screen.getByLabelText(/I reviewed Aria/));
  vi.mocked(post).mockResolvedValueOnce({
    grant: { id: "grant", amount_minor: "500" },
    balance: {},
  });
  fireEvent.click(screen.getByRole("button", { name: confirm }));
  await screen.findByText(/spending credit added to Aria/);
  page.unmount();
  open();
  expect(amount()).toBeEnabled();
  expect(amount()).toHaveValue("");
});
