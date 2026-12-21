import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { earningsSchema } from "./model";
import { ProAgreement } from "./pro-agreement";
import "../../tests/dialog";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());

const offer = {
  id: "offer",
  revision: 1,
  state: "proposed",
  net_minor: "1500",
  terms: "Epic III to Legend V, paid after approval.",
  reason: "New prospective assignment pay offer.",
  created_at: "2026-11-05T12:00:00Z",
  accepted_at: null,
  replaces_id: "",
};
const base = {
  id: "assignment",
  order_id: "order-123456789",
  game: "MLBB",
  service: "Rank boost",
  order_state: "queued",
  version: 4,
  current: true,
  agreement: offer,
  accepted_agreement: null,
  agreements: [offer],
  agreements_next: 0,
  released: null,
  settlement_required: false,
  refunds_digest: "digest",
  release_eligible: false,
  release_blocks: ["agreement_not_accepted"],
  history: [],
  created_at: offer.created_at,
};

function view(data: unknown = base) {
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/agreements?")
      ? { agreements: [], next: 0 }
      : earningsSchema.parse(data),
    error: null,
    loading: false,
    reload,
  }));
  render(
    <MemoryRouter initialEntries={["/booster/earnings/assignment"]}>
      <Routes>
        <Route path="/booster/earnings/:id" element={<ProAgreement />} />
      </Routes>
    </MemoryRouter>,
  );
  return reload;
}

it("shows whose turn it is, the summary and the terms beside the pay actions", () => {
  view();
  expect(screen.getByRole("heading", { name: "Pay agreement" })).toBeVisible();
  expect(screen.getByText("Your turn")).toBeVisible();
  // The amount in the status line is money (champagne).
  const line = screen.getByText(
    (_, node) =>
      node?.querySelector(":scope > .money") != null &&
      node.textContent === "Accept or decline USD 15.00.",
  );
  expect(line.querySelector(".money")).toHaveTextContent("USD 15.00");
  expect(screen.getByRole("link", { name: "order-12" })).toHaveAttribute(
    "href",
    "/booster/orders/order-123456789",
  );
  const terms = screen
    .getByRole("heading", { name: "Terms for this pay" })
    .closest("section") as HTMLElement;
  expect(
    within(terms).getByText("Epic III to Legend V, paid after approval."),
  ).toBeVisible();
  expect(screen.getByText("Waiting to start")).toBeVisible();
});

it("names a missing tick on the box, then accepts the exact offer", async () => {
  const reload = view();
  fireEvent.click(screen.getByRole("button", { name: "Accept this pay" }));
  const box = await screen.findByRole("checkbox", {
    name: /^I accept USD 15\.00 for this work\./,
  });
  expect(box).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Tick this box to continue.",
  );
  expect(post).not.toHaveBeenCalled();
  vi.mocked(post).mockResolvedValue(earningsSchema.parse(base));
  fireEvent.click(box);
  fireEvent.click(screen.getByRole("button", { name: "Accept this pay" }));
  expect(await screen.findByText("Accepted")).toBeVisible();
  expect(
    screen.getByText("Saved. Pay is released after the work is approved."),
  ).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    "/booster/earnings/assignment/accept",
    {
      version: 4,
      agreement_id: "offer",
      refunds_digest: "digest",
      reason: "",
      evidence: "",
    },
    expect.anything(),
  );
  expect(reload).toHaveBeenCalled();
});

it("declines from a dialog with the optional note staff see", async () => {
  view();
  fireEvent.click(screen.getByRole("button", { name: "Decline this pay" }));
  const dialog = screen.getByRole("dialog", { name: "Decline this pay" });
  expect(
    within(dialog).getByText(/You cannot start work on it without/),
  ).toBeVisible();
  fireEvent.change(
    within(dialog).getByLabelText("Why (optional, staff see this)"),
    { target: { value: "The climb is longer than quoted." } },
  );
  vi.mocked(post).mockResolvedValue(earningsSchema.parse(base));
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Decline this pay" }),
  );
  expect(await screen.findByText("Declined")).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    "/booster/earnings/assignment/decline",
    expect.objectContaining({
      agreement_id: "offer",
      reason: "The climb is longer than quoted.",
    }),
    expect.anything(),
  );
});

it("says the pay changed when the server refuses a stale answer", async () => {
  view();
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("This pay changed."), {
      status: 409,
      code: "conflict",
    }),
  );
  fireEvent.click(
    screen.getByRole("checkbox", { name: /^I accept USD 15\.00/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept this pay" }));
  expect(
    await screen.findByText(
      "This pay changed. Refresh to see the latest before deciding.",
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Accept this pay" }),
  ).not.toBeInTheDocument();
});

it("shows a final pay instead of the offer actions", () => {
  const final = {
    ...offer,
    id: "final",
    state: "accepted",
    net_minor: "800",
    reason: "Half the games were played before the cancellation",
    accepted_at: "2026-11-07T10:00:00Z",
  };
  view({
    ...base,
    order_state: "cancelled",
    agreement: final,
    accepted_agreement: final,
    final: true,
    final_from_minor: "1500",
    release_blocks: ["refund_processing"],
  });
  expect(
    screen.getByText("Final pay", { selector: ".status-chip" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /Accept|Decline/ }),
  ).not.toBeInTheDocument();
});

it("names the work and says once where a settled pay stands", () => {
  const accepted = {
    ...offer,
    state: "accepted",
    accepted_at: "2026-11-05T12:10:00Z",
  };
  view({
    ...base,
    order_state: "in_progress",
    agreement: accepted,
    accepted_agreement: accepted,
    rank_route: null,
    release_blocks: ["work_not_approved"],
  });
  expect(screen.getByText(/MLBB/, { selector: ".wl-lead" })).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "Pay actions" }),
  ).not.toBeInTheDocument();
  // The status sits in the one note at the top, not again in a card.
  expect(
    screen.getAllByText("Pay is released after the work is approved."),
  ).toHaveLength(1);
});
