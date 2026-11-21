import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import Agenda from "./agenda";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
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
    const [start, end] = screen.getAllByRole("time");
    expect(start).toHaveAttribute("datetime", session.starts_at);
    expect(start).toHaveTextContent("01:30 GMT-4");
    expect(end).toHaveAttribute("datetime", session.ends_at);
    expect(end).toHaveTextContent("01:30 GMT-5");
    expect(screen.queryByText(/America\/New_York/)).toBeNull();
  },
);
