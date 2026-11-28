import { act, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useState } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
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
// A list that renders after its client data load, like #wanted-accounts.
function Accounts() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setShown(true);
    }, 20);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return (
    <>
      <h1>Accounts</h1>
      {shown && (
        <section id="wanted" tabIndex={-1} aria-label="Wanted">
          Wanted
        </section>
      )}
    </>
  );
}
// A page that lands its own target, like #purchase-review: it focuses its
// heading, then gives the panel its id.
function Own() {
  const [anchored, setAnchored] = useState(false);
  return (
    <>
      <h1>Order</h1>
      <section id={anchored ? "own" : undefined} aria-label="Own">
        <h2
          tabIndex={-1}
          ref={(element) => {
            if (!element || anchored) return;
            element.focus();
            setTimeout(() => {
              setAnchored(true);
            }, 10);
          }}
        >
          Your purchase review
        </h2>
      </section>
    </>
  );
}
const scrolled = vi.fn();
afterEach(() => {
  scrolled.mockClear();
  vi.useRealTimers();
  // jsdom has no scrollIntoView of its own.
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
});
function setup(entry = "/games/mlbb") {
  Element.prototype.scrollIntoView = scrolled;
  const router = createMemoryRouter(
    [
      {
        path: "/",
        Component: Shell,
        children: [
          { path: "games/mlbb", Component: Hub },
          { path: "games/mlbb/shop", Component: Shop },
          { path: "games/mlbb/record", Component: Record },
          { path: "games/mlbb/accounts", Component: Accounts },
          { path: "games/mlbb/own", Component: Own },
        ],
      },
    ],
    { initialEntries: [entry] },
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

async function landsOnWanted() {
  const target = await screen.findByRole("region", { name: "Wanted" });
  await waitFor(() => {
    expect(target).toHaveFocus();
  });
  expect(scrolled).toHaveBeenCalledOnce();
  expect(scrolled.mock.contexts[0]).toBe(target);
  expect(scrolled).toHaveBeenCalledWith({ block: "start" });
}

it("lands on a #fragment target that renders late, after a client navigation (round 39)", async () => {
  const router = setup();
  await act(() => router.navigate("/games/mlbb/accounts#wanted"));
  await landsOnWanted();
});

it("lands on a #fragment target that renders late, on the first load (round 39)", async () => {
  setup("/games/mlbb/accounts#wanted");
  await landsOnWanted();
});

it("leaves a target the page lands itself (#purchase-review)", async () => {
  const router = setup();
  await act(() => router.navigate("/games/mlbb/own#own"));
  const heading = screen.getByRole("heading", { name: "Your purchase review" });
  await waitFor(() => {
    expect(screen.getByRole("region", { name: "Own" })).toHaveAttribute(
      "id",
      "own",
    );
  });
  // Past the two frames the arrival would have waited.
  await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
  expect(scrolled).not.toHaveBeenCalled();
  expect(heading).toHaveFocus();
});

it("falls back to the h1 when a client navigation's target never appears", async () => {
  const router = setup();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await act(() => router.navigate("/games/mlbb/shop#missing"));
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).not.toHaveFocus();
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(heading).toHaveFocus();
  expect(scrolled).not.toHaveBeenCalled();
});
