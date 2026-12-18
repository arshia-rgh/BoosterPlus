import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import ShopQueue from "./queue";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());

function mount(path: string) {
  vi.mocked(useResource).mockReturnValue({
    data: { orders: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/shop/orders", element: <ShopQueue /> }],
        { initialEntries: [path] },
      )}
    />,
  );
}

it("reads an unknown queue as All instead of a hidden filter", () => {
  mount("/admin/shop/orders?queue=bogus");
  const views = screen.getByRole("navigation", {
    name: "Delivery queue views",
  });
  expect(views.querySelector('[aria-current="page"]')).toHaveTextContent("All");
  const path = String(vi.mocked(useResource).mock.calls[0]?.[0]);
  expect(path).not.toContain("delivery=");
  expect(path).not.toContain("state=");
  expect(
    screen.queryByRole("button", { name: "Clear filters" }),
  ).not.toBeInTheDocument();
});

it("still applies a known queue", () => {
  mount("/admin/shop/orders?queue=held");
  expect(String(vi.mocked(useResource).mock.calls[0]?.[0])).toContain(
    "delivery=held",
  );
});
