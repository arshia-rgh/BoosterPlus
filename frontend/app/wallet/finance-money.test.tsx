import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { TopupExceptions, WithdrawalQueue } from "./finance";
import { Deposits } from "./staff-history";

// AA2 (D1): on the admin Finance views only the amount takes the money style;
// the state beside it stays neutral and no line starts with "·".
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
};
function serve(data: unknown) {
  vi.mocked(useResource).mockReturnValue({
    data,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
}
function expectAmountOnly(heading: HTMLElement, amount: string, rest: string) {
  const money = heading.querySelector(".money");
  expect(money?.textContent).toBe(amount);
  expect(heading.textContent).toBe(`${amount} · ${rest}`);
}
it("styles a deposit heading's amount, not its state", () => {
  serve({ topups: [topup], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/finance/deposits"]}>
      <Deposits />
    </MemoryRouter>,
  );
  const heading = screen.getByRole("heading", { name: /^USD 48\.00/ });
  expectAmountOnly(
    heading,
    "USD 48.00",
    heading.textContent.split("· ")[1] ?? "",
  );
  expect(heading.textContent).not.toMatch(/ ·/);
});
it("styles a top-up exception's amount, not its review state", () => {
  serve({ topups: [topup] });
  render(
    <MemoryRouter>
      <TopupExceptions />
    </MemoryRouter>,
  );
  const line = screen.getByText(/Payment review$/, { selector: "strong" });
  expectAmountOnly(line, "USD 48.00", "Payment review");
});
it("styles the withdrawal summary's held cash", () => {
  serve({ withdrawals: [], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/finance/withdrawals"]}>
      <WithdrawalQueue />
    </MemoryRouter>,
  );
  const held = screen.getByText("Cash held on this page").nextElementSibling;
  expect(held).toHaveClass("money");
  expect(held).toHaveTextContent(/^USD 0\.00$/);
  expect(
    screen.getByText("Requests on this page").nextElementSibling,
  ).not.toHaveClass("money");
});
it("reads an unmapped deposit state in sentence case and keeps the top-up line's dots attached (AA3, AA4)", () => {
  serve({ topups: [{ ...topup, state: "standard" }], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/finance/deposits"]}>
      <Deposits />
    </MemoryRouter>,
  );
  const heading = screen.getByRole("heading", { name: /^USD 48\.00/ });
  expectAmountOnly(heading, "USD 48.00", "Standard");
  const line = screen.getByText(/^Top-up topup/, { selector: "small" });
  expect(line.textContent).toBe("Top-up topup\u00a0· Accepted settings 1");
  expect(screen.getByText(/rate/, { selector: "p" }).textContent).not.toMatch(
    / ·/,
  );
});
