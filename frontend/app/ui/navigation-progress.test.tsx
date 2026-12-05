import { act, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, Outlet } from "react-router";
import { expect, it } from "vitest";
import { NavigationProgress } from "./navigation-progress";

it("marks the bar pending only while the next page's data loads", async () => {
  let arrive = () => {};
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <>
          <NavigationProgress />
          <Outlet />
        </>
      ),
      children: [
        { index: true, element: <p>Home</p> },
        {
          path: "slow",
          loader: () =>
            new Promise((resolve) => {
              arrive = () => {
                resolve(null);
              };
            }),
          element: <p>Slow page</p>,
        },
      ],
    },
  ]);
  const { container } = render(<RouterProvider router={router} />);
  const bar = () => container.querySelector(".navigation-progress");
  // The sheet loads after hydration; the bar exists only once it has.
  await waitFor(() => {
    expect(bar()).not.toBeNull();
  });
  expect(bar()).not.toHaveAttribute("data-pending");
  expect(bar()).toHaveAttribute("aria-hidden", "true");
  void router.navigate("/slow");
  await waitFor(() => {
    expect(bar()).toHaveAttribute("data-pending");
  });
  expect(screen.getByText("Home")).toBeInTheDocument();
  act(() => {
    arrive();
  });
  await screen.findByText("Slow page");
  expect(bar()).not.toHaveAttribute("data-pending");
});
