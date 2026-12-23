import { movesMoney } from "../../tests/another-person";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { earningsSchema } from "./model";
import { EarningsDetail } from "./page";
import { StaffAgreement } from "./staff-agreement";
import "../../tests/dialog";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());

const accepted = {
  id: "agreed",
  revision: 1,
  state: "accepted",
  net_minor: "1500",
  terms: "Epic III to Legend V, paid after approval.",
  reason: "New prospective assignment pay offer.",
  created_at: "2026-11-05T12:00:00Z",
  accepted_at: "2026-11-05T12:10:00Z",
  replaces_id: "",
};
const base = {
  id: "assignment",
  order_id: "order-123456789",
  booster_id: "booster",
  booster_name: "Mina",
  game: "MLBB",
  service: "Rank boost",
  order_state: "cancelled",
  version: 4,
  current: true,
  agreement: accepted,
  accepted_agreement: accepted,
  agreements: [accepted],
  agreements_next: 0,
  released: null,
  settlement_required: false,
  refunds_digest: "",
  release_eligible: false,
  release_blocks: ["work_not_approved"],
  history: [],
  created_at: accepted.created_at,
};

function view(data: unknown, admin = true) {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/agreements?")
      ? { agreements: [], next: 0 }
      : earningsSchema.parse(data),
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  const route = admin
    ? "/admin/finance/booster-earnings/:id"
    : "/booster/earnings/:id";
  render(
    <MemoryRouter
      initialEntries={[
        admin
          ? "/admin/finance/booster-earnings/assignment"
          : "/booster/earnings/assignment",
      ]}
    >
      <Routes>
        <Route
          path={route}
          element={admin ? <StaffAgreement /> : <EarningsDetail />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

it("lets staff pay part of the agreed pay after a cancellation, naming every wrong field first", async () => {
  view(base);
  expect(movesMoney()).toBe(true);
  expect(
    screen.getByText(/^Agreed pay:/).querySelector(".money"),
  ).toHaveTextContent(/^USD 15\.00$/);
  // #570: the state note replaces the turn chip; staff's turn reads as info.
  expect(
    screen.getByText(
      "This order was cancelled. Decide what Mina gets for the work done.",
    ),
  ).toBeVisible();
  // The old jargon actions are gone.
  expect(
    screen.queryByRole("button", { name: /settlement|Verify|wallet release/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Set final pay" }));
  expect(await screen.findByText("Choose Full, Part or None.")).toBeVisible();
  expect(screen.getByText("Write at least 10 characters.")).toBeVisible();
  fireEvent.click(screen.getByLabelText("Part"));
  fireEvent.change(screen.getByLabelText("Amount (USD)"), {
    target: { value: "15.00" },
  });
  fireEvent.change(screen.getByLabelText("Why (the booster sees this)"), {
    target: { value: "Half the games were played before the cancellation" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 15.00" }));
  expect(
    await screen.findByText("Enter less than USD 15.00, or choose Full."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Amount (USD)"), {
    target: { value: "8.00" },
  });
  expect(
    screen.getByText("Mina gets USD 8.00, paid to their wallet now."),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  vi.mocked(post).mockResolvedValue(earningsSchema.parse(base));
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 8.00" }));
  const dialog = within(
    await screen.findByRole("dialog", { name: "Pay Mina USD 8.00?" }),
  );
  expect(
    dialog.getByText("This can't be undone. Mina is told the amount and why."),
  ).toBeVisible();
  fireEvent.click(dialog.getByRole("button", { name: "Pay now" }));
  await vi.waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe(
    "/admin/finance/booster-earnings/assignment/final",
  );
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    version: 4,
    agreement_id: "agreed",
    net_minor: "800",
    reason: "Half the games were played before the cancellation",
    release: true,
  });
});

it("keeps invalid final-pay drafts and submits exactly 2,000 Unicode characters per field", async () => {
  view(base);
  vi.mocked(post).mockResolvedValue(earningsSchema.parse(base));
  fireEvent.click(screen.getByLabelText("Full, USD 15.00"));
  const reason = screen.getByLabelText("Why (the booster sees this)");
  const note = screen.getByLabelText("Staff note (optional)");
  const review = screen.getByRole("button", { name: "Pay USD 15.00" });
  const limit = "🎮".repeat(2000);
  fireEvent.change(reason, { target: { value: " " + "🎮".repeat(9) } });
  fireEvent.change(note, { target: { value: "staff\0note" } });
  fireEvent.click(review);
  expect(reason).toHaveAccessibleDescription(/Write at least 10 characters/);
  expect(note).toHaveAttribute("aria-invalid", "true");

  for (const field of [reason, note])
    fireEvent.change(field, { target: { value: limit + " " } });
  fireEvent.click(review);
  for (const field of [reason, note]) {
    expect(field).toHaveAccessibleDescription(/Use 2,000 characters or fewer/);
    expect(field).toHaveValue(limit + " ");
    expect(field).not.toHaveAttribute("maxlength");
  }
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();

  for (const field of [reason, note])
    fireEvent.change(field, { target: { value: limit } });
  fireEvent.click(review);
  fireEvent.click(
    within(await screen.findByRole("dialog")).getByRole("button", {
      name: "Pay now",
    }),
  );
  expect(post).toHaveBeenCalledWith(
    "/admin/finance/booster-earnings/assignment/final",
    expect.objectContaining({
      reason: limit,
      evidence: limit,
      net_minor: "1500",
    }),
    expect.anything(),
  );
});

it("closes the pay with nothing after a confirmation", async () => {
  view(base);
  fireEvent.click(screen.getByLabelText("None, USD 0.00"));
  fireEvent.change(screen.getByLabelText("Why (the booster sees this)"), {
    target: { value: "The order was cancelled before any work started" },
  });
  expect(
    screen.getByText("Mina gets nothing. Their pay for this order closes."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Close with no pay" }));
  expect(
    await screen.findByRole("dialog", {
      name: "Close Mina's pay with nothing?",
    }),
  ).toBeVisible();
});

it("blocks final pay while a case is open", () => {
  view({ ...base, release_blocks: ["service_review_open"] });
  expect(
    screen.getByText("An open case on this order must close first."),
  ).toBeVisible();
  expect(
    screen.getByText(/Close the open case on this order first\./),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Open case" })).toHaveAttribute(
    "href",
    "/admin/orders/order-123456789?section=payment",
  );
  expect(screen.queryByLabelText("Part")).not.toBeInTheDocument();
});

const final = {
  ...accepted,
  id: "final",
  revision: 2,
  net_minor: "800",
  reason: "Half the games were played before the cancellation",
  replaces_id: "agreed",
};

it("tells staff a set pay waits for the customer's refund", () => {
  view({
    ...base,
    agreement: final,
    accepted_agreement: final,
    final: true,
    final_from_minor: "1500",
    release_blocks: ["financial_review_pending"],
  });
  // Said once, not twice.
  expect(
    screen.getAllByText(/paid once the customer's refund finishes/),
  ).toHaveLength(1);
  expect(
    screen.getByText(
      "Final pay is set to USD 8.00. It's paid once the customer's refund finishes.",
    ),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Pay USD 8.00" })).toBeDisabled();
});

it("shows the booster the final amount, the agreed amount and why", () => {
  view(
    {
      ...base,
      booster_id: undefined,
      booster_name: undefined,
      agreement: final,
      accepted_agreement: final,
      final: true,
      final_from_minor: "1500",
      released: {
        net_minor: "800",
        released_at: "2026-11-07T10:02:00Z",
        reason: "Staff released your accepted earnings.",
      },
      release_blocks: ["already_released"],
      history: [
        {
          id: "event",
          agreement_id: "final",
          action: "final_set",
          detail:
            "Staff set your final pay for this order to USD 8.00, from USD 15.00. Reason: Half the games were played before the cancellation",
          created_at: "2026-11-07T10:02:00Z",
        },
      ],
    },
    false,
  );
  expect(
    screen.getByText("Final pay", { selector: ".status-chip" }),
  ).toBeVisible();
  expect(screen.getByText("Agreed:").querySelector(".money")).toHaveTextContent(
    /^USD 15\.00$/,
  );
  expect(
    screen.getByText("Half the games were played before the cancellation"),
  ).toBeVisible();
  expect(screen.getByText(/Paid to your wallet on/)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /Accept|Decline/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText("Final pay set by PLAYORA support", {
      selector: "strong",
    }),
  ).toBeInTheDocument();
});

it("shows a refusal that names no field beside the button", async () => {
  view(base);
  fireEvent.click(screen.getByLabelText("Full, USD 15.00"));
  fireEvent.change(screen.getByLabelText("Why (the booster sees this)"), {
    target: { value: "All the agreed work was finished first" },
  });
  const refused = new APIError("refused");
  refused.status = 409;
  refused.code = "pay_final_not_allowed";
  vi.mocked(post).mockRejectedValue(refused);
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 15.00" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Pay now" }));
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.getByRole("button", { name: "Pay USD 15.00" })).toBeVisible();
});

it("saves without paying while the customer's refund is processing", async () => {
  view({ ...base, release_blocks: ["financial_review_pending"] });
  fireEvent.click(screen.getByLabelText("Part"));
  fireEvent.change(screen.getByLabelText("Amount (USD)"), {
    target: { value: "8.00" },
  });
  fireEvent.change(screen.getByLabelText("Why (the booster sees this)"), {
    target: { value: "Half the games were played before the refund" },
  });
  expect(
    screen.getByText("Mina gets USD 8.00 once the customer's refund finishes."),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Set final pay to USD 8.00" }),
  );
  const dialog = within(
    await screen.findByRole("dialog", {
      name: "Set Mina's final pay to USD 8.00?",
    }),
  );
  expect(dialog.queryByText(/can't be undone/)).not.toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Save" })).toBeVisible();
});

it("keeps a running order on the normal offer path, even after a refund", () => {
  view({
    ...base,
    order_state: "in_progress",
    settlement_required: true,
    release_blocks: ["work_not_approved", "settlement_review_required"],
  });
  expect(screen.queryByRole("heading", { name: "Set final pay" })).toBeNull();
  // One landmark, not two with the same name (axe landmark-unique).
  expect(screen.getAllByRole("region", { name: "Pay actions" })).toHaveLength(
    1,
  );
  const changePay = screen.getByRole("button", { name: "Change pay offer" });
  expect(changePay.closest("[data-edit-entry]")).not.toBeNull();
  fireEvent.click(changePay);
  expect(
    screen.getByLabelText("New pay (USD)").closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(
    screen.getByText("Agreed pay").closest("[data-edit-entry]"),
  ).toBeNull();
});

it("names a missing pay acceptance on the box alone, in one alert (#644)", async () => {
  const proposed = {
    ...accepted,
    id: "offer",
    state: "proposed",
    accepted_at: null,
  };
  view(
    {
      ...base,
      order_state: "in_progress",
      agreement: proposed,
      accepted_agreement: null,
      agreements: [proposed],
    },
    false,
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept USD 15.00" }));
  fireEvent.click(screen.getByRole("button", { name: "Accept this pay" }));
  const box = await screen.findByRole("checkbox", {
    name: /^I accept USD 15\.00/,
  });
  await vi.waitFor(() => {
    expect(box).toHaveFocus();
  });
  expect(box).toHaveAttribute("aria-invalid", "true");
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Tick this box to continue.",
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(box);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

// #570 round 1 (Q6): a proposal is never shown as agreed pay.
it("shows a first proposal as proposed, not as agreed pay", () => {
  const proposal = {
    ...accepted,
    state: "proposed",
    net_minor: "4000",
    accepted_at: null,
  };
  view({
    ...base,
    order_state: "in_progress",
    agreement: proposal,
    accepted_agreement: null,
    agreements: [proposal],
    release_blocks: ["agreement_not_accepted"],
  });
  const agreed = screen.getByText("Agreed pay").closest("div");
  expect(agreed).toHaveTextContent("Not set");
  expect(agreed).toHaveTextContent("Proposed: USD 40.00 net");
  expect(agreed?.querySelector(".staff-money")?.textContent).toBe("USD 40.00");
});
