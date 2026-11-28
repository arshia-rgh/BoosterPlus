import { render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import "../../tests/dialog";
import { useResource } from "../orders/resource";
import SelectedGrant from "./grant-receipt";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const grant = {
  id: "spent-grant",
  user_id: "customer",
  amount_minor: "2500",
  remaining_minor: "0",
  categories: ["shop", "accounts"],
  customer_message: "Thank you for your feedback",
  created_at: "2026-11-03T12:00:00Z",
  expires_at: null,
};
it("recovers a fully spent grant with its original value and category restrictions", () => {
  vi.mocked(useResource).mockReturnValue({
    data: grant,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <SelectedGrant endpoint="/wallet" id="spent-grant" />
    </MemoryRouter>,
  );
  expect(vi.mocked(useResource)).toHaveBeenCalledWith(
    "/wallet/grants/spent-grant",
    expect.anything(),
  );
  expect(
    screen.getByRole("heading", { name: "Spending credit receipt" }),
  ).toHaveFocus();
  // AB3 (D1): the title reads the same; only its amounts are money.
  const title = screen.getByRole("heading", {
    name: "USD 0.00 remaining of USD 25.00",
  });
  expect(
    [...title.querySelectorAll(".money")].map((e) => e.textContent),
  ).toEqual(["USD 0.00", "USD 25.00"]);
  expect(
    screen.getByText(/For Shop, Accounts. One shared amount/),
  ).toBeVisible();
  expect(
    screen.getByText("No spending credit remains from this grant."),
  ).toBeVisible();
});
it("does not expose stale grant details after a missing or foreign receipt fails", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: grant,
    error: new Error("This receipt is unavailable"),
    loading: false,
    reload,
  });
  render(
    <MemoryRouter>
      <SelectedGrant endpoint="/admin/finance/wallets/person" id="missing" />
    </MemoryRouter>,
  );
  expect(
    screen.queryByText("Thank you for your feedback"),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Check this credit receipt again" }),
  );
  expect(reload).toHaveBeenCalledOnce();
});
