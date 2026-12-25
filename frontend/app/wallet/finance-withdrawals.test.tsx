import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { AuthorizedIdentity } from "../identity/frame";
import { APIError, post, sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import { WithdrawalQueue } from "./finance-withdrawals";
import { withdrawalSchema, type Withdrawal } from "./model";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));

const address = "0x" + "ab".repeat(20);
const hash = "0x" + "cd".repeat(32);
const paused = { refunds: 1, amount_minor: "5000" };
const request = {
  id: "request",
  request_key: "key",
  user_id: "customer",
  person: {
    id: "customer",
    portal: "customer",
    display_name: "Aria",
    email: "",
  },
  amount_minor: "1500",
  state: "processing",
  currency: "USDT",
  network: "BSC",
  address,
  claimed_by: "staff",
  claimed_by_name: "Sam",
  created_at: "2026-12-01T10:00:00Z",
};
/** What the server holds; a reload reads it again. */
let served: Withdrawal;
const change = (values: object) => {
  served = withdrawalSchema.parse({ ...request, ...values });
};
beforeEach(() => {
  vi.mocked(post).mockReset();
  vi.mocked(useResource).mockImplementation(() => {
    const [, again] = useState(0);
    return {
      data: { withdrawals: [served], next: "" },
      error: null,
      loading: false,
      requestedAt: undefined,
      reload: () => {
        again((count) => count + 1);
      },
    };
  });
});
function mount(owner: boolean) {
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
  return render(
    <MemoryRouter
      initialEntries={[
        "/admin/finance/withdrawals?portal=customer&withdrawal=request",
      ]}
    >
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <WithdrawalQueue />
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  ).container;
}
const button = (name: string) => screen.queryByRole("button", { name });
const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
function fillTransfer() {
  type("BNB Smart Chain transaction hash", hash);
  type("Time the transfer was sent", "2026-12-02T10:00:05");
}
const frozen = () =>
  Object.assign(new APIError("Paused"), { code: "wallet_frozen", status: 409 });

it("tells the administrator who holds the request not to pay a paused wallet", () => {
  change({ paused });
  const view = mount(false);
  expect(view).toHaveTextContent(
    "Don't send this money. The wallet is paused.",
  );
  expect(view).toHaveTextContent("USD 50.00 still has to be taken back.");
  expect(screen.getByRole("link", { name: "Open wallet" })).toHaveAttribute(
    "href",
    "/admin/finance/wallets/customer",
  );
  expect(view).toHaveTextContent("Only the owner can record it.");
  expect(button("Copy receiving address")).toBeNull();
  expect(button("Record completed transfer")).toBeNull();
  expect(button("Record sent transfer")).toBeNull();
  press("Fail and release hold");
  expect(view).toHaveTextContent(
    "USD 15.00 goes back to available cash, but the wallet stays paused.",
  );
});

it("changes nothing for a wallet that is not paused", () => {
  change({});
  const view = mount(true);
  expect(view).not.toHaveTextContent("Don't send this money");
  expect(button("Copy receiving address")).toBeVisible();
  expect(button("Record completed transfer")).toBeVisible();
  expect(button("Record sent transfer")).toBeNull();
});

it("records a sent transfer for the owner, with a reason, on another's request", async () => {
  change({ paused, claimed_by: "other", address: "" });
  vi.mocked(post).mockImplementation(() => {
    change({
      state: "completed",
      transaction_hash: hash,
      sent_at: "2026-12-02T10:00:05Z",
      paused,
      paused_record: {
        reason: "Sent before the refund",
        staff: "Guide",
        created_at: "2026-12-02T11:00:00Z",
      },
    });
    return Promise.resolve(served);
  });
  const view = mount(true);
  press("Record sent transfer");
  const first = screen.getByLabelText("BNB Smart Chain transaction hash");
  expect(first).toHaveFocus();
  press("Back");
  expect(button("Record sent transfer")).toHaveFocus();
  press("Record sent transfer");
  screen.getByRole("button", { name: "Confirm completed transfer" }).focus();
  press("Confirm completed transfer");
  expect(
    screen.getByLabelText("BNB Smart Chain transaction hash"),
  ).toHaveFocus();
  fillTransfer();
  press("Confirm completed transfer");
  expect(screen.getByLabelText("Why you record it")).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  expect(view).toHaveTextContent("Enter at least 10 characters.");
  type("Why you record it", "  Sent before the refund ");
  press("Confirm completed transfer");
  expect(
    await screen.findByText(
      "Recorded by the owner while the wallet was paused",
    ),
  ).toBeVisible();
  expect(post).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining("/withdrawals/request/"),
    expect.objectContaining({
      state: "completed",
      transaction_hash: hash,
      reason: "Sent before the refund",
    }),
    expect.anything(),
  );
  expect(view).toHaveTextContent("Sent before the refund");
  expect(view).toHaveTextContent("The wallet stays paused.");
  expect(screen.getByText("Review USD 15.00 withdrawal")).toHaveFocus();
});

it.each([true, false])(
  "keeps what was typed when the wallet is paused meanwhile (owner: %s)",
  async (owner) => {
    change({});
    vi.mocked(post).mockImplementation(() => {
      change({ paused });
      return Promise.reject(frozen());
    });
    const view = mount(owner);
    press("Record completed transfer");
    fillTransfer();
    press("Confirm completed transfer");
    const refusal = (await screen.findByText("Nothing was recorded.")).closest(
      "[tabindex='-1']",
    );
    expect(refusal).toHaveFocus();
    if (owner) {
      expect(
        screen.getByLabelText("BNB Smart Chain transaction hash"),
      ).toHaveValue(hash);
      expect(screen.getByLabelText("Why you record it")).toHaveValue("");
      expect(refusal).toHaveTextContent("add your reason and confirm again");
      expect(screen.queryByText(/Record it only if it has/)).toBeNull();
      // "Add your reason and confirm again" must not lead to the release form.
      press("Back");
      expect(screen.queryByText("Nothing was recorded.")).toBeNull();
      press("Fail and release hold");
      expect(screen.queryByText("Nothing was recorded.")).toBeNull();
      // Opening the record form again is a new try; what was typed is kept.
      press("Back");
      press("Record sent transfer");
      expect(screen.queryByText("Nothing was recorded.")).toBeNull();
      expect(
        screen.getByLabelText("BNB Smart Chain transaction hash"),
      ).toHaveValue(hash);
    } else {
      expect(refusal).toHaveTextContent(hash);
      expect(refusal).toHaveTextContent("give the owner this transaction hash");
      expect(button("Copy transaction hash")).toBeVisible();
      expect(button("Confirm completed transfer")).toBeNull();
    }
    expect(view).toHaveTextContent(
      "Don't send this money. The wallet is paused.",
    );
  },
);

it("closes the administrator's form when a reload shows the wallet paused", () => {
  change({});
  const view = mount(false);
  press("Record completed transfer");
  type("BNB Smart Chain transaction hash", hash);
  change({ paused });
  press("Refresh withdrawal queue");
  expect(screen.queryByLabelText("Why you record it")).toBeNull();
  expect(view).toHaveTextContent("give the owner this transaction hash");
  expect(view).toHaveTextContent(hash);
  // No time was typed, so none is shown.
  expect(view).not.toHaveTextContent("Sent ");
  expect(button("Fail and release hold")).toBeVisible();
});

it.each([undefined, paused])(
  "leaves the owner a way on when another person claims the request (%s)",
  (state) => {
    change({ state: "pending", claimed_by: undefined });
    mount(true);
    press("Fail and release hold");
    change({ claimed_by: "other", paused: state });
    press("Refresh withdrawal queue");
    expect(button("Confirm failure and release")).toBeNull();
    expect(screen.getByText("Take over this held request")).toBeVisible();
    if (state) expect(button("Record sent transfer")).toBeVisible();
  },
);

it("says a failed withdrawal went back to a wallet that stays paused", () => {
  change({ state: "failed", reason: "Not sent", paused });
  expect(mount(false)).toHaveTextContent(
    "The wallet stays paused.USD 50.00 still has to be taken back.",
  );
});
