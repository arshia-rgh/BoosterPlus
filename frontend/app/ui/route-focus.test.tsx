import { act, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import { Link, Outlet, useSearchParams } from "../portal-router";
import { RouteFocus } from "./route-focus";

function Shell() {
  return (
    <>
      <RouteFocus />
      <nav>
        <Link to="/games/mlbb/shop">Shop</Link>
        <Link to="/games/mlbb/shop?region=global">Global</Link>
        <Link to="/games/mlbb/record">Record</Link>
      </nav>
      <main id="main">
        <Outlet />
      </main>
    </>
  );
}
function Hub() {
  return <h1>Mobile Legends</h1>;
}
function Shop() {
  const [params] = useSearchParams();
  return <h1>Mobile Legends shop {params.get("region")}</h1>;
}
function Record() {
  // A page that moves focus itself (a record section) keeps it.
  return (
    <>
      <h1>Order</h1>
      <div
        tabIndex={-1}
        data-testid="section"
        ref={(element) => {
          element?.focus();
        }}
      />
    </>
  );
}
function setup() {
  const router = createMemoryRouter(
    [
      {
        path: "/",
        Component: Shell,
        children: [
          { path: "games/mlbb", Component: Hub },
          { path: "games/mlbb/shop", Component: Shop },
          { path: "games/mlbb/record", Component: Record },
        ],
      },
    ],
    { initialEntries: ["/games/mlbb"] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("leaves focus alone on the first load", () => {
  setup();
  expect(screen.getByRole("heading", { level: 1 })).not.toHaveFocus();
});

it("focuses the new page's h1 after a client navigation (§7.4)", async () => {
  const router = setup();
  await act(() => router.navigate("/games/mlbb/shop"));
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent("Mobile Legends shop");
  expect(heading).toHaveFocus();
  expect(heading).toHaveAttribute("tabindex", "-1");
});

it("keeps focus when only the search parameters change", async () => {
  const router = setup();
  await act(() => router.navigate("/games/mlbb/shop"));
  screen.getByRole("link", { name: "Global" }).focus();
  await act(() => router.navigate("/games/mlbb/shop?region=global"));
  expect(screen.getByRole("link", { name: "Global" })).toHaveFocus();
});

it("does not fight a page that moves focus itself", async () => {
  const router = setup();
  await act(() => router.navigate("/games/mlbb/record"));
  expect(screen.getByTestId("section")).toHaveFocus();
});
