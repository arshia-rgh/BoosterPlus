import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { BoosterQueue } from "./booster-workspace";
import type { Work } from "./model";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());

const base: Work = {
  coordination_id: "thread",
  coordination_shared: true,
  order_id: "208636ff-0de7-4000-8000-000000000004",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "Mobile Legends",
  service: "rank_boost",
  state: "in_progress",
  mode: "account",
  secret_hours: 1,
  alias: "Assigned staff",
  progress: 40,
  completion_pending: false,
  note: "",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-11-19T00:00:00Z",
};

it("shows each assignment as one table row with one row link and pay as text (card #567)", () => {
  vi.mocked(useResource).mockReturnValue({
    data: {
      items: [
        {
          ...base,
          earnings_id: "earning-1",
          pay_net_minor: "2400",
          pay_agreement_state: "accepted",
        },
        {
          ...base,
          order_id: "11111111-0de7-4000-8000-000000000001",
          service: "Ranked wins",
          mode: "together",
          earnings_id: "earning-2",
          pay_net_minor: "3200",
          pay_agreement_state: "proposed",
        },
      ],
      next: "",
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/orders"]}>
      <BoosterQueue />
    </MemoryRouter>,
  );
  const table = screen.getByRole("table");
  expect(
    within(table)
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent),
  ).toEqual(["Assignment", "Service", "Mode", "Status", "Progress", "Pay"]);
  const rows = within(table).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(2);
  const [first, second] = rows as [HTMLElement, HTMLElement];
  // The service's name, never the raw key.
  expect(first).not.toHaveTextContent("rank_boost");
  const links = within(first).getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveTextContent("208636ff");
  expect(links[0]).toHaveAccessibleName(
    "View assignment 208636ff · Rank boost · Mobile Legends",
  );
  expect(links[0]).toHaveAttribute(
    "href",
    "/booster/orders/208636ff-0de7-4000-8000-000000000004",
  );
  expect(first).toHaveTextContent("Rank boost");
  expect(first).toHaveTextContent("Mobile Legends");
  expect(first).toHaveTextContent("Play on account");
  expect(first).toHaveTextContent("Reported progress, 40%");
  // Pay is text, not a link, and its figures are mono (uxpro N-5).
  const pay = first.querySelector(".money");
  expect(pay).toHaveTextContent("USD 24.00");
  expect(pay?.closest("a")).toBeNull();
  expect(first).toHaveTextContent("USD 24.00 agreed");
  expect(second).toHaveTextContent("Ranked wins");
  expect(second).toHaveTextContent("Play together");
  // A proposal links to its review in Earnings.
  expect(
    within(second).getByRole("link", {
      name: "proposed · review it in Earnings",
    }),
  ).toHaveAttribute("href", "/booster/earnings/earning-2");
  expect(second).toHaveTextContent("USD 32.00");
});
