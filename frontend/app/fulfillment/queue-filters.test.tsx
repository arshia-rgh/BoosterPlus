import { fireEvent, render, screen } from "@testing-library/react";
import { Suspense, use } from "react";
import { createMemoryRouter, MemoryRouter, useLocation } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { BoosterQueue } from "./booster-workspace";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
function Location() {
  return <output aria-label="Current query">{useLocation().search}</output>;
}
it("applies the status at once, keeps the typed search and resets pagination", () => {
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
  // Card #567 (board ProOrders): the status applies at once and resets
  // pagination; the search waits for Enter or a pause in typing.
  fireEvent.change(screen.getByLabelText("Search game or full order ID"), {
    target: { value: "Mobile" },
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=active&after=older",
  );
  fireEvent.change(screen.getByLabelText("Assignment status"), {
    target: { value: "review" },
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=review",
  );
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "search=Mobile",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
});

it("offers Clear filters when filtered results are empty", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { items: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/orders?state=review&search=x"]}>
      <BoosterQueue />
      <Location />
    </MemoryRouter>,
  );
  expect(screen.getByText("No assignments match these filters.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "state=review",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "search=",
  );
  expect(screen.getByLabelText("Search game or full order ID")).toHaveValue("");
});

it("searches without the cleared status while Clear filters is still rendering (card #634)", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { items: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  const never = new Promise<never>(() => undefined);
  // Holds the router's transition after Clear filters, as a slow render does.
  function Slow() {
    if (!useLocation().search.includes("state=")) use(never);
    return null;
  }
  const router = createMemoryRouter(
    [
      {
        path: "/booster/orders",
        element: (
          <>
            <BoosterQueue />
            <Suspense fallback={null}>
              <Slow />
            </Suspense>
          </>
        ),
      },
    ],
    { initialEntries: ["/booster/orders?state=completed"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  const search = screen.getByLabelText("Search game or full order ID");
  fireEvent.change(search, { target: { value: "Fulfillment journey" } });
  fireEvent.submit(search);
  expect(router.state.location.search).toBe("?search=Fulfillment+journey");
});
