import type { ContextType } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { AfterCancellation } from "../payments/after-cancellation";
import { FinalPayOutcome } from "./final-pay";
import { earningsSchema } from "./model";
import { payStatus } from "./page";
import { StaffAgreement } from "./staff-agreement";
import { StaffEarningsList } from "./staff-list";
import "../../tests/dialog";

// Card #1076: pay for an order that used spending credit waits for the owner.
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
  get: vi.fn(),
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
const partly = { credit_minor: "800", cash_minor: "1700", total_minor: "2500" };
const base = {
  id: "assignment",
  order_id: "order-123456789",
  booster_id: "booster",
  booster_name: "Mina",
  game: "MLBB",
  service: "Rank boost",
  order_state: "completed",
  version: 4,
  current: true,
  agreement: accepted,
  accepted_agreement: accepted,
  agreements: [accepted],
  agreements_next: 0,
  released: null as unknown,
  settlement_required: false,
  refunds_digest: "",
  release_eligible: true,
  release_blocks: [] as string[],
  history: [] as unknown[],
  created_at: accepted.created_at,
  credit_funding: partly as unknown,
};
const only = "Only the owner can approve this pay.";

type Identity = ContextType<typeof AuthorizedIdentity>;
function view(
  data: unknown,
  role: "owner" | "administrator",
  page = "agreement",
) {
  const list = page.startsWith("list");
  const item = earningsSchema.parse(data);
  vi.mocked(useResource).mockImplementation((path) => ({
    data: list
      ? {
          earnings: [item],
          next: "",
          ...(page === "list?order_id=order"
            ? {
                totals: {
                  order_id: "order",
                  assignments: 1,
                  agreed_minor: "1500",
                  released_minor: "0",
                  pending_minor: "1500",
                },
              }
            : {}),
        }
      : path.includes("/agreements?")
        ? { agreements: [], next: 0 }
        : item,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <AuthorizedIdentity.Provider
      value={{ session: { user: { role } } } as unknown as Identity}
    >
      <MemoryRouter initialEntries={["/" + page]}>
        <Routes>
          <Route path="/list" element={<StaffEarningsList />} />
          <Route path="/:id" element={<StaffAgreement />} />
        </Routes>
      </MemoryRouter>
    </AuthorizedIdentity.Provider>,
  );
}

it("shows the owner how the customer paid and pays with a recorded reason", async () => {
  view(base, "owner");
  expect(
    screen.getByText(
      "Work approved. This order was paid partly with spending credit, so Mina's USD 15.00 needs your approval.",
    ),
  ).toBeVisible();
  const box = screen
    .getByRole("heading", { name: "How the customer paid for this order" })
    .closest("section");
  expect(box).toHaveTextContent("Spending creditUSD 8.00");
  expect(box).toHaveTextContent("CashUSD 17.00");
  expect(box).toHaveTextContent("Order totalUSD 25.00");
  expect(screen.queryByText(only)).not.toBeInTheDocument();
  vi.mocked(post).mockResolvedValue(earningsSchema.parse(base));
  fireEvent.click(
    screen.getByRole("button", { name: "Approve and pay USD 15.00" }),
  );
  const dialog = within(
    await screen.findByRole("dialog", {
      name: "Approve and pay Mina USD 15.00?",
    }),
  );
  expect(dialog.getByText("Customer paid with spending credit")).toBeVisible();
  fireEvent.click(dialog.getByRole("button", { name: "Approve and pay" }));
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(dialog.getByLabelText("Why you approve it"), {
    target: { value: "Checked the launch offer" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Approve and pay" }));
  await vi.waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/finance/booster-earnings/assignment/release",
      expect.objectContaining({ reason: "Checked the launch offer" }),
      earningsSchema,
    );
  });
});

it("gives an administrator no pay button and says who approves", () => {
  view(
    { ...base, credit_funding: { ...partly, cash_minor: "0" } },
    "administrator",
  );
  expect(
    screen.getByText(
      "Waiting for the owner. This order was paid fully with spending credit, so only the owner can approve Mina's USD 15.00.",
    ),
  ).toBeVisible();
  expect(screen.getByText(only)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /pay USD/i }),
  ).not.toBeInTheDocument();
});

it("keeps a cash order as it was for an administrator", () => {
  view({ ...base, credit_funding: undefined }, "administrator");
  expect(screen.getByText("Work approved. Pay Mina USD 15.00.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Pay USD 15.00" })).toBeEnabled();
  expect(
    screen.queryByText("How the customer paid for this order"),
  ).not.toBeInTheDocument();
});

it("records the owner's approval in the box and the events", () => {
  view(
    {
      ...base,
      release_eligible: false,
      release_blocks: ["already_released"],
      released: {
        id: "release",
        agreement_id: "agreed",
        net_minor: "1500",
        reason: "Checked the launch offer",
        released_at: "2026-11-06T12:00:00Z",
      },
      history: [
        {
          id: "event",
          agreement_id: "agreed",
          action: "released",
          detail: "Paid",
          created_at: "2026-11-06T12:00:00Z",
        },
      ],
      credit_funding: {
        ...partly,
        approval: {
          name: "Sample owner",
          reason: "Checked the launch offer",
          at: "2026-11-06T12:00:00Z",
        },
      },
    },
    "administrator",
  );
  expect(screen.getByText("Approved by the owner")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Events" }));
  expect(screen.getByText("Approved by the owner and paid")).toBeVisible();
  expect(screen.getAllByText("Checked the launch offer")).toHaveLength(2);
});

const final = { ...base, final: true, final_from_minor: "2000" };
const pending = {
  release_eligible: false,
  release_blocks: ["financial_review_pending"],
};
it.each([
  [
    "owner",
    pending,
    "Final pay is set to USD 15.00. It needs your approval once the customer's refund finishes.",
  ],
  [
    "administrator",
    pending,
    "Final pay is set to USD 15.00. It waits for the owner's approval once the customer's refund finishes.",
  ],
  [
    "owner",
    { refunds_digest: "refund" },
    "The customer's refund is finished. Mina's final pay of USD 15.00 needs your approval.",
  ],
  [
    "administrator",
    { refunds_digest: "refund" },
    "Waiting for the owner. The customer's refund is finished, and only the owner can approve Mina's final pay of USD 15.00.",
  ],
  // A replaced booster's final pay has no customer refund to name.
  ["owner", {}, "Mina's final pay of USD 15.00 needs your approval."],
] as const)(
  "says where a final pay stands for the %s",
  (role, change, line) => {
    view({ ...final, ...change }, role);
    expect(screen.getByText(line)).toBeVisible();
    const pay = screen.queryByRole("button", {
      name: "Approve and pay USD 15.00",
    });
    if (role === "administrator") {
      expect(pay).toBeNull();
      // Phones hide the actions, so the box repeats it there.
      expect(
        screen
          .getAllByText(only)
          .map((line) => line.hasAttribute("data-phone-only")),
      ).toEqual([false, true]);
    } else if (change === pending) expect(pay).toBeDisabled();
    else expect(pay).toBeEnabled();
  },
);

it("names the open case that holds a final pay, not a refund", () => {
  view(
    {
      ...final,
      release_eligible: false,
      release_blocks: ["service_review_open"],
    },
    "owner",
  );
  expect(screen.getByText("A case on this order is open.")).toBeVisible();
});

const again = {
  ...final,
  order_state: "cancelled",
  settlement_required: true,
  release_eligible: false,
  release_blocks: ["settlement_review_required"],
  final_refund_at: "2026-11-07T12:00:00Z",
  history: [
    {
      id: "event",
      agreement_id: "agreed",
      action: "final_set",
      detail: "Staff set your final pay",
      created_at: "2026-11-06T12:00:00Z",
    },
  ],
};
it.each([
  ["owner", partly],
  ["administrator", partly],
  ["administrator", undefined],
] as const)(
  "asks the %s for a new final pay after another refund",
  (role, credit_funding) => {
    view({ ...again, credit_funding }, role);
    expect(screen.getByText("Set Mina's final pay again.")).toBeVisible();
    expect(
      screen.getByText(
        "The customer got another refund after final pay was set to USD 15.00. That amount no longer counts.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Set final pay again" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /^(Approve and pay|Pay USD|Back)/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Events" }));
    expect(
      screen.getByText("The final pay of USD 15.00 no longer counts."),
    ).toBeVisible();
    // The pay the booster agreed to, not the earlier final amount.
    expect(screen.getByLabelText("Full, USD 20.00")).toBeVisible();
    expect(screen.queryByText(only)).not.toBeInTheDocument();
  },
);

it.each([
  [{}, "Set to USD 15.00, waiting for the owner"],
  [pending, "Set to USD 15.00, waiting for refund"],
  // Another refund came: staff must decide again.
  [
    {
      settlement_required: true,
      release_eligible: false,
      release_blocks: ["settlement_review_required"],
    },
    "Not set",
  ],
])("says in the case checklist what a final pay waits for", (change, line) => {
  const item = earningsSchema.parse({ ...final, ...change });
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/refunds")
      ? { transfers: [] }
      : { earnings: [item], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <AfterCancellation
      orderID="order"
      orderState="cancelled"
      cases={[]}
      activeCaseID=""
      revision={0}
      openCase={vi.fn()}
      showRefunds={vi.fn()}
    />,
    { wrapper: MemoryRouter },
  );
  const row = screen.getByText("Booster pay").closest("li");
  expect(row).toHaveTextContent(line);
});

it("does not name a refund to a booster whose final pay has none", () => {
  const item = earningsSchema.parse({ ...final, credit_funding: undefined });
  const line = "Waiting for a staff review before pay.";
  expect(payStatus(item, false).line).toBe(line);
  render(<FinalPayOutcome item={item} />, { wrapper: MemoryRouter });
  expect(screen.getByText(line)).toBeVisible();
});

const undecided = {
  ...base,
  order_state: "cancelled",
  release_eligible: false,
  release_blocks: ["settlement_review_required"],
};
it("lets an administrator set a final pay without promising it now", () => {
  view(undecided, "administrator");
  fireEvent.click(screen.getByLabelText("Full, USD 15.00"));
  expect(
    screen.getByText("Mina gets USD 15.00 once the owner approves it."),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Set final pay to USD 15.00" }),
  ).toBeVisible();
});

function choose(label: string, reason = "The customer agreed to this") {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.change(screen.getByLabelText("Why (the booster sees this)"), {
    target: { value: reason },
  });
}
const part = (value: string) => {
  fireEvent.change(screen.getByLabelText(/^Amount/), { target: { value } });
};
const change = () => {
  fireEvent.click(screen.getByRole("button", { name: "Change final pay" }));
};

it("only saves the owner's change of a final pay for a credit order", async () => {
  view(final, "owner");
  change();
  const heading = screen.getByRole("heading", { name: "Change final pay" });
  expect(heading).toHaveFocus();
  expect(heading.nextElementSibling).toHaveTextContent(
    "Agreed pay: USD 20.00 · Final pay now: USD 15.00",
  );
  choose("Full, USD 20.00");
  vi.mocked(post).mockResolvedValue(earningsSchema.parse(final));
  fireEvent.click(
    screen.getByRole("button", { name: "Set final pay to USD 20.00" }),
  );
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText("Final pay now").nextSibling).toHaveTextContent(
    "USD 15.00",
  );
  expect(dialog.getByText("New final pay").nextSibling).toHaveTextContent(
    "USD 20.00",
  );
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await vi.waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/finance/booster-earnings/assignment/final",
      expect.objectContaining({ net_minor: "2000", release: false }),
      earningsSchema,
    );
  });
});

it("refuses the same amount while the final pay counts, and goes back", () => {
  view(final, "administrator");
  change();
  choose("Part");
  part("15.00");
  fireEvent.click(
    screen.getByRole("button", { name: "Set final pay to USD 15.00" }),
  );
  expect(
    screen.getAllByText("This is already the final pay. Choose another amount.")
      .length,
  ).toBeGreaterThan(0);
  expect(screen.getByLabelText(/^Amount/)).toHaveAccessibleDescription(
    /This is already the final pay/,
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(
    screen.getByRole("button", { name: "Change final pay" }),
  ).toHaveFocus();
});

it("takes the same amount as a new decision after another refund", async () => {
  view(again, "administrator");
  choose("Part");
  part("15.00");
  fireEvent.click(
    screen.getByRole("button", { name: "Set final pay to USD 15.00" }),
  );
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByText("New final pay")).toBeVisible();
  expect(dialog.queryByText("Final pay now")).not.toBeInTheDocument();
});

it.each([
  [
    { ...final, version: 5, agreement: { ...accepted, net_minor: "1200" } },
    "The amount changed while this window was open. It is now USD 12.00, not USD 15.00.",
  ],
  // The same amount, but another refund ended the decision.
  [again, "This pay changed. Refresh to see the latest before deciding."],
])("says that nothing was paid when the pay moved on", async (now, line) => {
  view(final, "owner");
  fireEvent.click(
    screen.getByRole("button", { name: "Approve and pay USD 15.00" }),
  );
  fireEvent.change(await screen.findByLabelText("Why you approve it"), {
    target: { value: "Checked the launch offer" },
  });
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("changed"), { code: "pay_offer_changed" }),
  );
  vi.mocked(get).mockResolvedValue(earningsSchema.parse(now));
  fireEvent.click(screen.getByRole("button", { name: "Approve and pay" }));
  const dialog = await screen.findByRole("dialog", {
    name: "The final pay changed",
  });
  const note = within(dialog).getByRole("alert");
  expect(note).toHaveTextContent("Nothing was paid." + line);
  expect(note.parentElement).toHaveFocus();
  expect(
    within(dialog).queryByRole("button", { name: "Approve and pay" }),
  ).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getAllByText("Close").at(-1) as HTMLElement);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("tells staff who changed a final pay, from what and why", () => {
  const event = (id: string, change: object) => ({
    id,
    agreement_id: id,
    action: "final_set",
    detail: "Staff set your final pay",
    created_at: "2026-11-06T12:00:00Z",
    final: { name: "Sample staff", reason: "Reason " + id, ...change },
  });
  view(
    {
      ...final,
      history: [
        // Set again after a refund was cancelled: no refund date.
        event("four", { net_minor: "1500", from_minor: "1500" }),
        event("three", {
          net_minor: "1500",
          from_minor: "1200",
          refund_at: "2026-11-06T11:00:00Z",
        }),
        event("two", { net_minor: "1200", from_minor: "1000" }),
        event("one", { net_minor: "1000" }),
      ],
    },
    "owner",
  );
  fireEvent.click(screen.getByRole("button", { name: "Events" }));
  const events = screen.getByText("Reason three").closest("section");
  for (const line of [
    "Final pay set again to USD 15.00",
    "The final pay of USD 12.00 no longer counts.",
    "Final pay changed from USD 10.00 to USD 12.00",
    "Final pay set to USD 10.00",
  ])
    expect(events).toHaveTextContent(line);
  expect(events).not.toHaveTextContent("from USD 15.00 to USD 15.00");
  expect(screen.getAllByText(/^Sample staff/)).toHaveLength(4);
});

it("lets the owner set and approve a final pay in one step", () => {
  view(undecided, "owner");
  fireEvent.click(screen.getByLabelText("Full, USD 15.00"));
  expect(
    screen.getByRole("button", { name: "Approve and pay USD 15.00" }),
  ).toBeVisible();
  fireEvent.click(screen.getByLabelText("None, USD 0.00"));
  expect(
    screen.getByRole("button", { name: "Close with no pay" }),
  ).toBeVisible();
});

it("marks the row and whose turn it is in the list", () => {
  view(base, "administrator", "list");
  const row = within(screen.getAllByRole("row")[1] as HTMLElement);
  expect(
    row.getByText("Customer paid partly with spending credit"),
  ).toBeVisible();
  expect(row.getByText("Owner's turn")).toBeVisible();
});

it("does not call a filtered page empty while more pages follow", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { earnings: [], next: "more" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(<StaffEarningsList />, { wrapper: MemoryRouter });
  expect(screen.queryByText(/No pay agreements/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "More agreements" })).toBeEnabled();
});

it("says the split once when the list shows one order", () => {
  view(base, "owner", "list?order_id=order");
  expect(screen.getByText(/^The customer paid with/)).toHaveTextContent(
    "The customer paid with USD 8.00 spending credit and USD 17.00 cash.",
  );
  expect(screen.queryByText(/Customer paid partly/)).not.toBeInTheDocument();
  expect(screen.getByText("Your turn")).toBeVisible();
});

it("reads all pay for the order again when the agreement was read again", () => {
  const reload = vi.fn();
  let item = earningsSchema.parse(base);
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("order_id=") ? { earnings: [item], next: "" } : item,
    error: null,
    loading: false,
    reload: path.includes("order_id=") ? reload : vi.fn(),
  }));
  const page = () => (
    <MemoryRouter initialEntries={["/agreement"]}>
      <Routes>
        <Route path="/:id" element={<StaffAgreement />} />
      </Routes>
    </MemoryRouter>
  );
  const { rerender } = render(page());
  rerender(page());
  expect(reload).not.toHaveBeenCalled();
  item = earningsSchema.parse(base);
  rerender(page());
  expect(reload).toHaveBeenCalledOnce();
});
