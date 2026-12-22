import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { earningsSchema } from "./model";
import { StaffEarningsList } from "./staff-list";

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
  accepted_at: null,
  replaces_id: "accepted",
};
const value = earningsSchema.parse({
  id: "assignment",
  order_id: "order-reference",
  booster_id: "booster",
  booster_name: "Sample booster",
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
  release_blocks: ["agreement_not_accepted"],
  history: [],
  created_at: accepted.created_at,
});
function show(page: unknown, entry = "/admin/finance/booster-earnings") {
  vi.mocked(useResource).mockReturnValue({
    data: page,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={[entry]}>
      <StaffEarningsList />
    </MemoryRouter>,
  );
}
it("uses authoritative whole-order totals and keeps order scope when paging", () => {
  show(
    {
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
    "/admin/finance/booster-earnings?order_id=order&state=proposed&user_id=person",
  );
  for (const amount of ["USD 70.00", "USD 20.00", "USD 50.00"])
    expect(screen.getByText(amount)).toHaveClass("staff-money");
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
it("shows the agreed amount with a pending revision, never the proposal as agreed (Q6)", () => {
  show({
    earnings: [value, { ...value, id: "offer", accepted_agreement: null }],
    next: "",
  });
  const [revision, offer] = screen.getAllByRole("row").slice(1);
  if (!revision || !offer) throw new Error("rows missing");
  const net = within(revision).getAllByRole("cell")[3];
  expect(net?.querySelector(".staff-money")).toHaveTextContent(/^USD 25\.00$/);
  expect(net).toHaveTextContent("Proposed revision: USD 10.00 net");
  expect(within(revision).getByText("Agreed, not yet released")).toBeVisible();
  const offered = within(offer).getAllByRole("cell")[3];
  expect(offered?.textContent).toBe("Proposed: USD 10.00 net");
  expect(within(offer).getByText("Proposed")).toBeVisible();
  expect(
    within(revision).getByRole("link", { name: "Order order-re" }),
  ).toHaveAttribute("href", "/admin/orders/order-reference");
});
it("asks the server for an agreement-state filter", () => {
  show(
    { earnings: [], next: "" },
    "/admin/finance/booster-earnings?state=declined",
  );
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/admin/finance/booster-earnings?after=&state=declined&user_id=",
    expect.anything(),
  );
  expect(screen.getByText(/^No pay agreements in this view/)).toBeVisible();
});

// #570 round 1: an empty later page keeps the way back to the first page.
it("keeps First agreements on an empty later page", () => {
  show({ earnings: [], next: "" }, "/admin/finance/booster-earnings?after=9");
  expect(screen.getByText(/No pay agreements in this view/)).toBeVisible();
  const first = screen.getByRole("button", { name: "First agreements" });
  expect(first).toBeEnabled();
});
