import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { TopupExceptions } from "./finance";
import { WithdrawalQueue } from "./finance-withdrawals";
import { Deposits } from "./staff-history";

// AA2 (D1): on the admin Finance views only the amount takes the money style;
// the state sits in its own pill (#570 tables).
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const topup = {
  policy_id: "policy",
  settings_version: 1,
  rate_mode: "fixed",
  fee_mode: "customer",
  request_key: "key",
  id: "topup",
  amount_minor: "4800",
  state: "review",
  created_at: "2026-11-03T12:00:00Z",
  user_id: "customer",
  person: {
    id: "customer",
    portal: "customer",
    display_name: "Maya",
    email: "",
  },
  credited_minor: "0",
  payments: [],
};
function serve(data: unknown) {
  vi.mocked(useResource).mockReturnValue({
    data,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
}
function firstRow() {
  const row = screen.getAllByRole("row")[1];
  if (!row) throw new Error("no row");
  return row;
}
it("styles a deposit's amount, not its state", () => {
  serve({ topups: [topup], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/finance/deposits"]}>
      <Deposits />
    </MemoryRouter>,
  );
  const money = within(firstRow()).getByText("USD 48.00");
  expect(money).toHaveClass("staff-money");
  expect(money.closest(".list-pill")).toBeNull();
});
it("styles a top-up exception's amount, not its review state", () => {
  serve({ topups: [topup] });
  render(
    <MemoryRouter>
      <TopupExceptions />
    </MemoryRouter>,
  );
  const row = firstRow();
  expect(within(row).getByText("USD 48.00")).toHaveClass("staff-money");
  expect(within(row).getByText("Payment review")).not.toHaveClass(
    "staff-money",
  );
});
it("styles the withdrawal summary's held cash", () => {
  serve({ withdrawals: [], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/finance/withdrawals"]}>
      <WithdrawalQueue />
    </MemoryRouter>,
  );
  const held = screen.getByText("Cash held on this page").nextElementSibling;
  expect(held).toHaveClass("staff-money");
  expect(held).toHaveTextContent(/^USD 0\.00$/);
  expect(
    screen.getByText("Requests on this page").nextElementSibling,
  ).not.toHaveClass("staff-money");
});
it("reads an unmapped deposit state in sentence case and keeps the top-up reference whole (AA3, AA4)", () => {
  serve({ topups: [{ ...topup, state: "standard" }], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/finance/deposits"]}>
      <Deposits />
    </MemoryRouter>,
  );
  const row = firstRow();
  expect(within(row).getByText("Standard")).toHaveClass("list-pill");
  expect(within(row).getByText("topup")).toHaveClass("staff-mono");
  expect(within(row).getByText("Accepted settings 1")).toBeVisible();
});
