import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "./resource";
import OrderList from "./list";
vi.mock("./resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
function Location() {
  const location = useLocation(),
    navigate = useNavigate();
  return (
    <>
      <output aria-label="Current query">{location.search}</output>
      <button onClick={() => void navigate(-1)}>Back</button>
    </>
  );
}
it("keeps customer filter drafts while collapsed, applies them explicitly and restores a prior URL", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { orders: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/orders?state=completed&after=older"]}>
      <OrderList />
      <Location />
    </MemoryRouter>,
  );
  const status = screen.getByLabelText("Order status"),
    disclosure = status.closest("details");
  expect(disclosure).not.toHaveAttribute("open");
  expect(
    screen.getByRole("list", { name: "Applied filters" }),
  ).toHaveTextContent("Completed");
  fireEvent.click(screen.getByText("Filters (1)"));
  fireEvent.change(status, { target: { value: "in_progress" } });
  fireEvent.change(screen.getByLabelText("Search game or full order ID"), {
    target: { value: "New game" },
  });
  fireEvent.click(screen.getByText("Filters (1)"));
  expect(status).toHaveValue("in_progress");
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=completed&after=older",
  );
  expect(screen.getByText("Filter edits are not applied yet.")).toBeVisible();
  fireEvent.click(screen.getByText("Filters (1)"));
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=in_progress&search=New+game",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Order status")).toHaveValue("completed");
  expect(screen.getByLabelText("Search game or full order ID")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Clear order filters" }));
  expect(
    screen.queryByRole("list", { name: "Applied filters" }),
  ).not.toBeInTheDocument();
  expect(
    within(screen.getByLabelText("Current query")).queryByText(/state=/),
  ).toBeNull();
});
