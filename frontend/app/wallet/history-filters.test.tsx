import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { Deposits, FinanceWalletActivity } from "./staff-history";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
function Location() {
  return <output aria-label="Current query">{useLocation().search}</output>;
}
it("keeps wallet identity visible and applies person/type drafts without carrying the old page", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { entries: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter
      initialEntries={[
        "/admin/finance?view=wallet-activity&portal=booster&after=older",
      ]}
    >
      <FinanceWalletActivity />
      <Location />
    </MemoryRouter>,
  );
  const identity = screen.getByLabelText("Wallet identity");
  expect(identity).toBeVisible();
  expect(identity.closest("details")).toBeNull();
  fireEvent.change(identity, { target: { value: "customer" } });
  fireEvent.change(screen.getByLabelText("Person ID"), {
    target: { value: "person" },
  });
  fireEvent.click(screen.getByText("Filters", { exact: true }));
  fireEvent.change(screen.getByLabelText("Activity type"), {
    target: { value: "refund" },
  });
  fireEvent.click(screen.getByText("Filters", { exact: true }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "portal=booster&after=older",
  );
  fireEvent.click(screen.getByRole("button", { name: "Filter activity" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "view=wallet-activity&portal=customer&user_id=person&kind=refund",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toContain(
    "person_portal=customer&user_id=person&kind=refund",
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?view=wallet-activity",
  );
  expect(screen.getByLabelText("Wallet identity")).toHaveValue("");
});
it("retains selected-deposit context until filters are explicitly applied and preserves the deposits tab on reset", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { topups: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter
      initialEntries={[
        "/admin/finance?view=deposits&topup=receipt&state=review",
      ]}
    >
      <Deposits />
      <Location />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("Showing the selected deposit.", { exact: false }),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Customer ID"), {
    target: { value: "customer" },
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "topup=receipt",
  );
  fireEvent.click(screen.getByRole("button", { name: "Filter deposits" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "view=deposits&state=review&user_id=customer",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "topup=",
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?view=deposits",
  );
});
