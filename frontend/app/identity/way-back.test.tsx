import { act, render, screen } from "@testing-library/react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { Outlet, useMatches } from "../portal-router";
import { SignInLayout } from "./sign-in-layout";
import { WayBackRecord } from "./way-back";

function Shell() {
  const open = !useMatches().some((match) => match.id === "private");
  return (
    <>
      <WayBackRecord open={open} />
      <Outlet />
    </>
  );
}
const page = (name: string) => ({ path: name, element: <h1>{name}</h1> });
function start() {
  return createBrowserRouter([
    {
      element: <Shell />,
      children: [
        { index: true, element: <h1>home</h1> },
        page("shop"),
        {
          id: "private",
          children: [
            page("orders"),
            {
              path: "login",
              element: (
                <SignInLayout enabled portal="customer">
                  <h1>login</h1>
                </SignInLayout>
              ),
            },
          ],
        },
      ],
    },
  ]);
}
const back = () => screen.getByRole("link", { name: "Back to PLAYORA" });

// One tab: the cases run in order, and the first has no page before it.
it("opens the homepage when no PLAYORA page came before", async () => {
  window.history.replaceState(null, "", "/login");
  const router = start();
  render(<RouterProvider router={router} />);
  expect(back()).toHaveAttribute("href", "/");
  act(() => {
    back().click();
  });
  await screen.findByRole("heading", { name: "home" });
  router.dispose();
});

it("goes back to the page the visitor came from, past pages behind sign-in", async () => {
  window.history.replaceState(null, "", "/");
  const router = start();
  render(<RouterProvider router={router} />);
  await act(() => router.navigate("/shop?region=global"));
  await act(() => router.navigate("/shop?region=global#token"));
  await act(() => router.navigate("/orders"));
  await act(() => router.navigate("/login"));
  // The fragment can hold a token, so it never shows in the link.
  expect(back()).toHaveAttribute("href", "/shop?region=global");
  const length = window.history.length;
  // An impatient second click still goes back once.
  const go = vi.spyOn(window.history, "go");
  act(() => {
    back().click();
    back().click();
  });
  await screen.findByRole("heading", { name: "shop" });
  expect(go).toHaveBeenCalledTimes(1);
  go.mockRestore();
  expect(window.location.search).toBe("?region=global");
  expect(window.location.hash).toBe("#token");
  // A real step back, not a new page on top of sign-in.
  expect((window.history.state as { idx: number }).idx).toBe(2);
  expect(window.history.length).toBe(length);
  router.dispose();
});

it("keeps the way back after the skip link", async () => {
  window.history.replaceState(null, "", "/");
  const router = start();
  render(<RouterProvider router={router} />);
  await act(() => router.navigate("/shop"));
  await act(() => router.navigate("/login"));
  // As the browser does for a plain #main link: an entry without state.
  act(() => {
    window.history.pushState(null, "", "/login#main");
    window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
  });
  expect(back()).toHaveAttribute("href", "/shop");
  act(() => {
    back().click();
  });
  await screen.findByRole("heading", { name: "shop" });
  router.dispose();
});

it("is not on the staff sign-in pages", () => {
  const router = createBrowserRouter([
    {
      path: "*",
      element: (
        <SignInLayout enabled portal="admin">
          <h1>login</h1>
        </SignInLayout>
      ),
    },
  ]);
  render(<RouterProvider router={router} />);
  expect(screen.queryByRole("link", { name: "Back to PLAYORA" })).toBeNull();
  router.dispose();
});
