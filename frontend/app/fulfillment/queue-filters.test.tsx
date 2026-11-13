import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { BoosterQueue } from "./booster-workspace";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
function Location() {
  return <output aria-label="Current query">{useLocation().search}</output>;
}
it("retains assignment filter drafts through collapse and resets pagination only when applied", () => {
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
  expect(
    screen
      .getByLabelText("Assignment status")
      .closest<HTMLElement>(".disclosure"),
  ).not.toHaveAttribute("data-open");
  fireEvent.click(screen.getByText("Filters (1)"));
  fireEvent.change(screen.getByLabelText("Assignment status"), {
    target: { value: "review" },
  });
  fireEvent.click(screen.getByText("Filters (1)"));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=active&after=older",
  );
  fireEvent.click(screen.getByRole("button", { name: "Filter assignments" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=review",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  expect(
    screen.getByRole("list", { name: "Applied filters" }),
  ).toHaveTextContent("Awaiting completion review");
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText("Assignment status")).toHaveValue("");
});
