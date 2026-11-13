import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { Deposits, FinanceWalletActivity } from "./staff-history";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
// jsdom has no modal dialog; ListFilters opens its Filters dialog with it.
const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });
});
afterEach(() => {
  for (const [name, descriptor] of [
    ["showModal", originalShow],
    ["close", originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
});
function Location() {
  return <output aria-label="Current query">{useLocation().search}</output>;
}
it("keeps wallet identity visible and applies person/type filters without carrying the old page", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { entries: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter
      initialEntries={[
        "/admin/finance/wallet-activity?portal=booster&after=older",
      ]}
    >
      <FinanceWalletActivity />
      <Location />
    </MemoryRouter>,
  );
  // Wallet identity stays visible as a segmented view switch (§6.3).
  const identity = screen.getByRole("group", { name: "Wallet identity" });
  expect(identity).toBeVisible();
  expect(identity.closest("details, .disclosure, dialog")).toBeNull();
  expect(
    within(identity).getByRole("button", { name: "Boosters" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(within(identity).getByRole("button", { name: "Customers" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?portal=customer",
  );
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  const filters = screen.getByRole("dialog", {
    name: "Filter wallet activity",
  });
  fireEvent.change(within(filters).getByLabelText("Activity type"), {
    target: { value: "refund" },
  });
  fireEvent.click(
    within(filters).getByRole("button", { name: "Apply filters" }),
  );
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?portal=customer&kind=refund",
  );
  fireEvent.change(screen.getByLabelText("Person ID"), {
    target: { value: "person" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?portal=customer&kind=refund&user_id=person",
  );
  // The view is the path (03 §3.1); filters never write `view=`.
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent("view=");
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toContain(
    "person_portal=customer&user_id=person&kind=refund",
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?portal=customer",
  );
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
      initialEntries={["/admin/finance/deposits?topup=receipt&state=review"]}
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
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?state=review&user_id=customer",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent("view=");
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "topup=",
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(screen.getByLabelText("Current query")).toBeEmptyDOMElement();
});
