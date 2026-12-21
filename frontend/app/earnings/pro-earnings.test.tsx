import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { ProEarnings } from "./pro-earnings";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const offer = {
  id: "offer",
  revision: 1,
  state: "proposed",
  net_minor: "4200",
  terms: "Epic II to Mythic.",
  reason: "",
  created_at: "2026-12-15T12:00:00Z",
  accepted_at: null,
  replaces_id: "",
};
const row = {
  id: "9e000001-0000-4000-8000-000000000001",
  order_id: "0d000001-0000-4000-8000-000000000001",
  game: "Mobile Legends",
  service: "rank_boost",
  service_name: "Rank boost",
  order_state: "on_hold",
  version: 1,
  current: true,
  agreement: offer,
  accepted_agreement: null,
  agreements: [offer],
  released: null,
  settlement_required: false,
  release_eligible: false,
  release_blocks: [],
  history: [],
  created_at: offer.created_at,
};

function view(search = "", earnings: unknown[] = [row], next = "") {
  vi.mocked(useResource).mockReturnValue({
    data: { earnings, next },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/earnings" + search]}>
      <ProEarnings />
    </MemoryRouter>,
  );
}

it("lists each agreement with its order, pay, order status and turn", () => {
  view();
  const table = screen.getByRole("region", { name: "Pay agreements" });
  expect(
    within(table).getByRole("link", { name: "Agreement 9e000001" }),
  ).toHaveAttribute("href", "/booster/earnings/" + row.id);
  expect(within(table).getByRole("link", { name: "0d000001" })).toHaveAttribute(
    "href",
    "/booster/orders/" + row.order_id,
  );
  expect(within(table).getByText("proposed net")).toBeVisible();
  expect(within(table).getByText("On hold")).toBeVisible();
  expect(within(table).getByText("Your turn")).toBeVisible();
  // One page only: no dead pager.
  expect(
    screen.queryByRole("navigation", { name: "Earnings pages" }),
  ).toBeNull();
});

it("reads the chosen status from the API and keeps it in the address", () => {
  view("?state=unreleased");
  expect(vi.mocked(useResource).mock.calls[0]?.[0]).toBe(
    "/booster/earnings?after=&state=unreleased",
  );
  expect(
    screen.getByRole("button", { name: "Agreed, not yet released" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Awaiting acceptance" }));
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toBe(
    "/booster/earnings?after=&state=proposed",
  );
});

it("ignores an unknown status and says when a view is empty", () => {
  view("?state=settled", []);
  expect(vi.mocked(useResource).mock.calls[0]?.[0]).toBe(
    "/booster/earnings?after=&state=",
  );
  expect(screen.getByText(/No pay agreements in this view/)).toBeVisible();
});
