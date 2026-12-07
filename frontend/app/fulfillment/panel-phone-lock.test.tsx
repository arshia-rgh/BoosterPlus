import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import FulfillmentPanel from "./panel";
import type { Work } from "./model";
import type { Detail } from "../orders/model";
import { StaffSlotsContext } from "../portal/staff-slots";
import { staffSlots } from "../admin/staff-slots";

// Round 14 (S2): below 768 the admin is for reading (R-088). The work's
// controls are edit entries; the phone keeps progress and the booster.
vi.mock("./actions", () => ({
  ExecutionActions: () => <button type="button">Save progress</button>,
  Assignment: () => <button type="button">Change booster</button>,
}));
vi.mock("./forecast", () => ({
  default: () => <button type="button">Save forecast</button>,
}));
vi.mock("./coordination", () => ({ default: () => null }));
vi.mock("./bookings", () => ({ default: () => null }));

const work: Work = {
  coordination_id: "",
  coordination_shared: false,
  order_id: "synthetic-order",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "Synthetic game",
  service: "Rank boost",
  state: "in_progress",
  mode: "account",
  secret_hours: 1,
  assigned_id: "booster-1",
  alias: "Kairo",
  progress: 60,
  completion_pending: false,
  note: "",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-11-20T00:00:00Z",
};
const detail = { order: { id: "synthetic-order" } } as Detail;
const panel = (value: Work | null) =>
  render(
    <MemoryRouter>
      <StaffSlotsContext value={staffSlots}>
        <FulfillmentPanel
          detail={detail}
          admin
          reload={vi.fn()}
          state={{
            work: value,
            missing: !value,
            error: null,
            checked: true,
            reload: vi.fn(),
          }}
        />
      </StaffSlotsContext>
    </MemoryRouter>,
  ).container;

it("keeps staff work controls off an admin phone, with progress and the booster (round 14, S2)", () => {
  const container = panel(work);
  for (const name of ["Save progress", "Change booster", "Save forecast"])
    expect(
      screen.getByRole("button", { name }).closest("[data-edit-entry]"),
    ).not.toBeNull();
  expect(screen.getByText(/Reported progress:/)).toHaveTextContent("60%");
  const summary = container.querySelector(".order-phone-summary");
  expect(summary).toHaveAttribute("data-phone-only");
  expect(summary).toHaveTextContent("Editing needs a larger screen");
  expect(summary).toHaveTextContent("Booster: Kairo");
});

it("keeps choosing a booster off an admin phone too (round 14, S2)", () => {
  const container = panel(null);
  expect(
    screen
      .getByRole("button", { name: "Change booster" })
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(container.querySelector(".order-phone-summary")).toHaveTextContent(
    "Booster: Not assigned",
  );
});

it("offers no phone note once the work has ended", () => {
  const container = panel({ ...work, state: "completed" });
  expect(container.querySelector(".order-phone-summary")).toBeNull();
});
