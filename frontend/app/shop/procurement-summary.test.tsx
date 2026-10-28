import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ProcurementSummary } from "./procurement-summary";

it("does not invent cost or selection time when evidence is missing", () => {
  render(
    <ProcurementSummary
      connection="nexus-production"
      value={{ stage: "selected", offer_id: "pack-86", ceiling_usd: "2" }}
    />,
  );
  expect(screen.getByText("Not recorded")).toBeVisible();
  expect(screen.getAllByText("Not confirmed")).toHaveLength(2);
  expect(screen.queryByText("USD 0")).not.toBeInTheDocument();
});
it("explains the exact private variance baseline without charging the customer", () => {
  render(
    <ProcurementSummary
      connection="fazercards-production"
      value={{
        stage: "selected",
        offer_id: "pack-86",
        selected_at: "2026-10-28T09:00:00Z",
        ceiling_usd: "2",
        actual_usd: "2.234567890123456789",
        variance_usd: "0.234567890123456789",
      }}
    />,
  );
  expect(
    screen.getByText("USD 0.234567890123456789 above saved ceiling"),
  ).toBeVisible();
  expect(
    screen.getByText(
      "PLAYORA covers this difference. The accepted customer total is unchanged.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
it("keeps an unselected purchase distinct from selected evidence", () => {
  render(
    <ProcurementSummary connection="" value={{ stage: "awaiting_payment" }} />,
  );
  expect(
    screen.getByText(/A source will be selected after verified payment/),
  ).toBeVisible();
  expect(
    screen.queryByText("Saved procurement ceiling"),
  ).not.toBeInTheDocument();
});

it("does not promise future selection for a cancelled unselected order", () => {
  render(<ProcurementSummary connection="" value={{ stage: "cancelled" }} />);
  expect(screen.getByText("No supplier purchase was started.")).toBeVisible();
  expect(
    screen.queryByText(/A source will be selected/),
  ).not.toBeInTheDocument();
});
