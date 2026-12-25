import { fireEvent, render, screen, within } from "@testing-library/react";
import { useRef, useState } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { APIError, post } from "../identity/api";
import type { StaffRefund, WalletBalance } from "./model";
import { WalletPause } from "./take-back";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));

const first: StaffRefund = {
  record_id: "record-1",
  topup_id: "11111111-0000-4000-8000-000000000001",
  amount_minor: "5000",
  missing_minor: "0",
  paused_at: "2026-12-24T09:40:00Z",
  other_pause: false,
};
const second: StaffRefund = {
  ...first,
  record_id: "record-2",
  topup_id: "22222222-0000-4000-8000-000000000002",
  amount_minor: "2500",
};
const balance: WalletBalance = {
  available_minor: "8000",
  held_minor: "1000",
  promo_available_minor: "0",
  pending_earnings_minor: "0",
  version: 1,
  frozen: true,
  eligible_promo_by_category: { shop: "0", accounts: "0", boosting: "0" },
};
type Served = { refunds: StaffRefund[]; balance: WalletBalance };
const open = (refunds: StaffRefund[]): Served => ({ refunds, balance });
const resumed: Served = {
  refunds: [],
  balance: { ...balance, available_minor: "3000", frozen: false },
};
/** The wallet page reads the wallet again after a decision, unless that read is slow. */
function Page({ now, next }: { now: Served; next?: Served | undefined }) {
  const [served, setServed] = useState(now);
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <MemoryRouter>
      <h1 ref={heading} tabIndex={-1}>
        Maya
      </h1>
      <WalletPause
        user="customer"
        name="Maya"
        {...served}
        heading={heading}
        answered={setServed}
        reload={() => {
          if (next) setServed(next);
        }}
      />
    </MemoryRouter>
  );
}
const show = (now: Served, next?: Served) =>
  render(<Page now={now} next={next} />).container;
const answer = (refund: StaffRefund, after: Served) => ({
  ...after,
  activity: {
    entries: [
      {
        kind: "topup_takeback",
        reference_id: refund.record_id,
        actor_name: "Sam",
        reason: "Refund checked",
        created_at: "2026-12-25T09:00:00Z",
      },
    ],
  },
});
function decide(button: string, confirm: string) {
  fireEvent.click(screen.getByRole("button", { name: button }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Why you take it back"), {
    target: { value: " Refund checked " },
  });
  fireEvent.click(within(dialog).getByRole("checkbox"));
  return {
    dialog,
    send: () => {
      fireEvent.click(within(dialog).getByRole("button", { name: confirm }));
    },
  };
}
beforeEach(() => {
  vi.mocked(post).mockReset();
});

it("takes one refund back, resumes the wallet and shows who, when and why", async () => {
  vi.mocked(post).mockResolvedValue(answer(first, resumed));
  const view = show(open([first]), resumed);
  expect(view).toHaveTextContent("Available cash afterUSD 30.00");
  const { dialog, send } = decide(
    "Take back USD 50.00 and resume wallet",
    "Take back and resume",
  );
  expect(dialog).toHaveTextContent("Take back USD 50.00 from Maya?");
  expect(dialog).toHaveTextContent("the wallet resumes right away");
  send();
  expect(await screen.findByText("Taken back by Sam")).toBeVisible();
  expect(post).toHaveBeenCalledExactlyOnceWith(
    "/admin/finance/wallets/customer/refunds/record-1/take-back",
    expect.objectContaining({
      amount_minor: "5000",
      reason: "Refund checked",
      checked: true,
    }),
    expect.anything(),
  );
  expect(view).toHaveTextContent("Spending and withdrawals resumed.");
  expect(view).toHaveTextContent("Refund checked");
  expect(screen.queryByRole("button", { name: /^Take back/ })).toBeNull();
  expect(screen.getByRole("heading", { name: "Maya" })).toHaveFocus();
});

it("keeps the wallet paused while a second refund is open", async () => {
  vi.mocked(post).mockResolvedValue(answer(first, open([second])));
  const view = show(open([first, second]), open([second]));
  expect(view).toHaveTextContent(
    "Another refunded top-up is open: USD 25.00 for 22222222.",
  );
  expect(view).toHaveTextContent("resumes when both are taken back");
  const { dialog, send } = decide("Take back USD 50.00", "Take back");
  expect(dialog).toHaveTextContent(
    "The wallet stays paused, because another refunded top-up is still open.",
  );
  send();
  expect(
    await screen.findByRole("button", {
      name: "Take back USD 25.00 and resume wallet",
    }),
  ).toBeVisible();
  expect(view).toHaveTextContent("Taken back by Sam");
});

it("tells the outcome before the wallet has been read again", async () => {
  vi.mocked(post).mockResolvedValue(answer(first, resumed));
  const view = show(open([first]));
  decide(
    "Take back USD 50.00 and resume wallet",
    "Take back and resume",
  ).send();
  expect(await screen.findByText("Taken back by Sam")).toBeVisible();
  expect(view).toHaveTextContent("Spending and withdrawals resumed.");
  expect(view).not.toHaveTextContent("still open");
  expect(screen.queryByRole("button", { name: /^Take back/ })).toBeNull();
});

it("offers the refund the cash covers before an older one it does not", () => {
  show(open([{ ...first, missing_minor: "100" }, second]));
  expect(
    screen.getByRole("button", { name: "Take back USD 25.00" }),
  ).toBeVisible();
});

it("says how much is missing and offers nothing to take", () => {
  const view = show(open([{ ...first, missing_minor: "1250" }]));
  expect(view).toHaveTextContent("MissingUSD 12.50");
  expect(view).toHaveTextContent("Not enough available cash");
  expect(screen.queryByRole("button")).toBeNull();
});

it("does not promise to resume a wallet that has another reason to be paused", () => {
  const view = show(open([{ ...first, other_pause: true, paused_at: null }]));
  expect(view).not.toHaveTextContent("Paused on");
  expect(view).toHaveTextContent("Finance still reviews another top-up.");
  expect(
    screen.getByRole("button", { name: "Take back USD 50.00" }),
  ).toBeVisible();
});

it("explains a pause without a refund, and nothing while the wallet is open", () => {
  expect(show(open([]))).toHaveTextContent("paused for Finance review.");
  expect(show(resumed).textContent).toBe("Maya");
});

it.each([
  ["refund_taken_back", 409, "Someone else already took this money back."],
  ["wallet_insufficient", 409, "There isn't enough available cash any more."],
  ["topup_payment_changed", 409, "Something changed since you opened"],
])(
  "ends the window when the server answers %s",
  async (code, status, words) => {
    vi.mocked(post).mockRejectedValue(
      Object.assign(new APIError(code), { code, status }),
    );
    const view = show(open([first]));
    const { dialog, send } = decide(
      "Take back USD 50.00 and resume wallet",
      "Take back and resume",
    );
    send();
    expect(
      await within(dialog).findByText(words, { exact: false }),
    ).toBeVisible();
    expect(
      within(dialog).queryByRole("button", { name: "Take back and resume" }),
    ).toBeNull();
    expect(view).not.toHaveTextContent("Taken back by");
  },
);
