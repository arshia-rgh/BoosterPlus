import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { earningsSchema } from "./model";
import { EarningsDetail, EarningsList } from "./page";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const accepted = {
  id: "accepted",
  revision: 1,
  state: "accepted",
  net_minor: "2500",
  terms: "Complete the agreed twenty ranked wins",
  reason: "Initial reviewed assignment",
  created_at: "2026-11-03T12:00:00Z",
  accepted_at: "2026-11-03T12:10:00Z",
  replaces_id: "",
};
const proposed = {
  ...accepted,
  id: "proposal",
  revision: 3,
  state: "proposed",
  net_minor: "1000",
  terms: "Complete the remaining eight ranked wins",
  accepted_at: null,
  replaces_id: "accepted",
};
const value = earningsSchema.parse({
  id: "assignment",
  order_id: "order",
  game: "MLBB",
  service: "Ranked wins",
  order_state: "in_progress",
  version: 4,
  current: true,
  agreement: proposed,
  accepted_agreement: accepted,
  agreements: [proposed],
  agreements_next: 3,
  released: null,
  settlement_required: false,
  release_eligible: false,
  release_blocks: [
    "agreement_not_accepted",
    "work_not_approved",
    "unrecognized_future_review",
  ],
  history: [],
  created_at: accepted.created_at,
});
it("keeps the agreed pay and the new offer readable during a reduction and loads earlier terms", () => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/agreements?")
      ? { agreements: [accepted], next: 0 }
      : value,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter initialEntries={["/booster/earnings/assignment"]}>
      <Routes>
        <Route path="/booster/earnings/:id" element={<EarningsDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  // One line says whose turn it is and what declining keeps.
  expect(screen.getByText("Your turn")).toBeVisible();
  expect(
    screen.getByText("Accept USD 10.00, or decline to keep USD 25.00."),
  ).toBeVisible();
  // While an offer waits, both the agreed and the new terms are open to read.
  const terms = within(
    screen
      .getByText("Work and pay terms", { selector: "summary" })
      .closest("details") as HTMLElement,
  );
  expect(terms.getByText(accepted.terms)).toBeVisible();
  expect(
    terms.getByRole("heading", { name: "New offer · USD 10.00" }),
  ).toBeVisible();
  expect(terms.getByText(proposed.terms)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Accept USD 10.00" }),
  ).toBeVisible();
  expect(
    screen.queryByText("unrecognized_future_review"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("History", { selector: "summary" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Load older agreements" }),
  );
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/booster/earnings/assignment/agreements?before=3",
    expect.anything(),
  );
  expect(
    screen.getByText("Revision 1 · USD 25.00 net · accepted"),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Load older agreements" }),
  ).not.toBeInTheDocument();
});

it("uses authoritative whole-order totals rather than adding the current page and keeps order scope when paging", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      earnings: [value],
      next: "next-share",
      totals: {
        order_id: "order",
        assignments: 4,
        agreed_minor: "7000",
        released_minor: "2000",
        pending_minor: "5000",
      },
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter
      initialEntries={[
        "/admin/finance?view=booster-earnings&order_id=order&state=proposed&user_id=person",
      ]}
    >
      <EarningsList admin />
    </MemoryRouter>,
  );
  expect(screen.getByText("USD 70.00")).toBeVisible();
  expect(screen.getByText("USD 20.00")).toBeVisible();
  expect(screen.getByText("USD 50.00")).toBeVisible();
  expect(screen.queryByLabelText("Earnings status")).not.toBeInTheDocument();
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/admin/finance/booster-earnings?after=&order_id=order",
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("button", { name: "More agreements" }));
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/admin/finance/booster-earnings?after=next-share&order_id=order",
    expect.anything(),
  );
});

it("says approved work waits for payout and keeps unchanged terms closed until asked", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      ...value,
      agreement: accepted,
      accepted_agreement: accepted,
      work_approved: true,
      release_eligible: true,
      release_blocks: [],
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/earnings/assignment"]}>
      <Routes>
        <Route path="/booster/earnings/:id" element={<EarningsDetail />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(
    screen.getByText("Work approved. Waiting for staff to pay you."),
  ).toBeVisible();
  expect(screen.getByText("Not yet")).toBeVisible();
  const summary = screen.getByText("Work and pay terms", {
    selector: "summary",
  });
  expect(summary.closest("details")).not.toHaveAttribute("open");
  expect(screen.getByText(accepted.terms)).not.toBeVisible();
  fireEvent.click(summary);
  expect(screen.getByText(accepted.terms)).toBeVisible();
});
