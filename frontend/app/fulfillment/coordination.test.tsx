import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import Coordination from "./coordination";
import type { Work } from "./model";

const work: Work = {
  coordination_id: "conversation",
  coordination_shared: true,
  order_id: "work",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "Synthetic game",
  service: "Boost",
  state: "in_progress",
  mode: "account",
  secret_hours: 1,
  alias: "Assigned booster",
  progress: 20,
  completion_pending: false,
  note: "Reviewed",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-10-12T00:00:00Z",
};

it.each([
  ["an existing chat (a link)", work, "link"],
  ["no chat yet (a button)", { ...work, coordination_id: "" }, "button"],
] as const)(
  "never makes Open the shared chat the work section's jade primary: %s (Z1)",
  (_, value, role) => {
    render(
      <MemoryRouter initialEntries={["/admin/orders/work?section=fulfillment"]}>
        <Coordination work={value} audience="admin" reload={() => undefined} />
      </MemoryRouter>,
    );
    const open = screen.getByRole(role, { name: "Open the shared chat" });
    // Navigation: secondary, so "Save progress" stays the view's one primary.
    expect(open).toHaveClass("button", "secondary");
  },
);

it.each([
  [
    "customer",
    "/orders/work/progress",
    "account",
    "/orders/work/messages?channel=coordination",
  ],
  [
    "staff",
    "/admin/orders/work?section=fulfillment",
    "admin",
    "/admin/orders/work?section=messages&channel=coordination",
  ],
] as const)(
  "opens the %s order's own shared chat address (round 36, 03 §3.1)",
  (_, at, audience, href) => {
    render(
      <MemoryRouter initialEntries={[at]}>
        <Coordination
          work={work}
          audience={audience}
          local
          reload={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: "Open the shared chat" }),
    ).toHaveAttribute("href", href);
  },
);
