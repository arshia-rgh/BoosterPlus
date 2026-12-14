import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import Agenda from "./agenda";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());

const session = (id: string, state: "confirmed" | "proposed") => ({
  id,
  order_id: `${id}0000-0de7-4000-8000-000000000004`,
  game: "Mobile Legends",
  starts_at: "2099-11-15T19:00:00Z",
  ends_at: "2099-11-15T21:00:00Z",
  timezone: "UTC",
  state,
});

function mount() {
  vi.mocked(useResource).mockReturnValue({
    data: {
      items: [session("aaaa", "confirmed"), session("bbbb", "proposed")],
      next: "",
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <Agenda />
    </MemoryRouter>,
  );
}

it("lists every upcoming session, with proposals needing a response (card #567)", () => {
  mount();
  expect(
    screen.getByRole("heading", { level: 2, name: "Upcoming sessions" }),
  ).toBeVisible();
  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(2);
  const [first, second] = items as [HTMLElement, HTMLElement];
  // The time leads, in R-006's session format, then the game and the link.
  expect(first.querySelector("time")).toHaveAttribute(
    "datetime",
    "2099-11-15T19:00:00Z",
  );
  expect(first).toHaveTextContent("Mobile Legends · Play together");
  expect(within(first).getByText("Confirmed")).toBeVisible();
  expect(
    within(first).getByRole("link", { name: /View assignment aaaa0000/ }),
  ).toHaveAttribute(
    "href",
    "/booster/orders/aaaa0000-0de7-4000-8000-000000000004?section=sessions",
  );
  expect(within(second).getByText("Response needed")).toBeVisible();
});

vi.mock("../ui/format", async (original) => ({
  ...(await original<typeof import("../ui/format")>()),
  useTimeZone: () => "America/New_York",
}));

it("distinguishes the two local 01:30 sessions in the agenda", () => {
  const session = {
    id: "session-1",
    order_id: "order-1",
    game: "Mobile Legends",
    starts_at: "2026-11-01T05:30:00Z",
    ends_at: "2026-11-01T06:30:00Z",
    timezone: "America/New_York",
    state: "confirmed",
  };
  vi.mocked(useResource).mockReturnValue({
    data: { items: [session], next: "" },
    loading: false,
    error: null,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <Agenda />
    </MemoryRouter>,
  );
  const [time] = screen.getAllByRole("time");
  expect(time).toHaveAttribute("datetime", session.starts_at);
  expect(time).toHaveTextContent("01:30 GMT-4");
  expect(time).toHaveTextContent("01:30 GMT-5");
  expect(screen.queryByText(/America\/New_York/)).toBeNull();
});
