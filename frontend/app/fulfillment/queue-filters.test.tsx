import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { BoosterQueue } from "./booster-workspace";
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
it("keeps assignment filter edits as a draft and resets pagination only when applied", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { items: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/orders?state=active&after=older"]}>
      <BoosterQueue />
      <Location />
    </MemoryRouter>,
  );
  // The shared ListFilters (DESIGN §6.9): one Filters button with the count.
  fireEvent.click(screen.getByRole("button", { name: /^Filters\s*1$/ }));
  fireEvent.change(screen.getByLabelText("Assignment status"), {
    target: { value: "review" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close filters" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=active&after=older",
  );
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  fireEvent.change(screen.getByLabelText("Assignment status"), {
    target: { value: "review" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=review",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  expect(
    screen.getByRole("button", {
      name: "Remove assignment status filter: Awaiting completion review",
    }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "state=",
  );
});
