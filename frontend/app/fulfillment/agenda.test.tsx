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

function mount(compact: boolean) {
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
      <Agenda compact={compact} />
    </MemoryRouter>,
  );
}

it("shows Today's next session as one block, not a list (R-094)", () => {
  mount(true);
  const region = screen.getByRole("region", { name: "Next confirmed session" });
  expect(within(region).queryByRole("list")).toBeNull();
  expect(region.querySelector(".booster-next-session")).not.toBeNull();
  // Only the first session; the time leads, in R-006's session format.
  expect(region).toHaveTextContent("Mobile Legends · Play together");
  expect(region.querySelector("time")).toHaveAttribute(
    "datetime",
    "2099-11-15T19:00:00Z",
  );
  expect(
    within(region).getByRole("link", { name: /View assignment aaaa0000/ }),
  ).toHaveAttribute(
    "href",
    "/booster/orders/aaaa0000-0de7-4000-8000-000000000004?section=sessions",
  );
  expect(within(region).queryByText(/bbbb0000/)).toBeNull();
  expect(within(region).queryByText("Response needed")).toBeNull();
});

it("lists every session on the calendar, with proposals needing a response", () => {
  mount(false);
  const region = screen.getByRole("region", { name: "Session agenda" });
  const items = within(region).getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(
    within(items[1] as HTMLElement).getByText("Response needed"),
  ).toBeVisible();
  expect(within(items[0] as HTMLElement).getByText("Confirmed")).toBeVisible();
});

vi.mock("../ui/format", async (original) => ({
  ...(await original<typeof import("../ui/format")>()),
  useTimeZone: () => "America/New_York",
}));

it.each([true, false])(
  "distinguishes the two local 01:30 sessions in the agenda (compact %s)",
  (compact) => {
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
        <Agenda compact={compact} />
      </MemoryRouter>,
    );
    const [time] = screen.getAllByRole("time");
    expect(time).toHaveAttribute("datetime", session.starts_at);
    expect(time).toHaveTextContent("01:30 GMT-4");
    expect(time).toHaveTextContent("01:30 GMT-5");
    expect(screen.queryByText(/America\/New_York/)).toBeNull();
  },
);
