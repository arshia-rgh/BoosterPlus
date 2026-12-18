import { Suspense, use } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, Link, useLocation } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, it } from "vitest";
import { useSearchParams } from "./portal-router";
import { useUrlSort } from "./ui/data-table";

const never = new Promise<never>(() => undefined);

// Holds the router's transition once the first change is in the URL, as a
// slow render does: the page keeps showing (and handling) the old params.
function Slow() {
  if (useLocation().search.includes("status=open")) use(never);
  return null;
}

function Filters() {
  const [params, setParams] = useSearchParams();
  const sort = useUrlSort(
    params,
    setParams,
    { key: "updated", direction: "descending" },
    ["updated", "created"],
  );
  return (
    <>
      <button
        onClick={() => {
          sort.change({ key: "created", direction: "ascending" });
        }}
      >
        Sort
      </button>
      <button
        onClick={() => {
          setParams((previous) => {
            previous.set("status", "open");
            return previous;
          });
        }}
      >
        Status
      </button>
      <button
        onClick={() => {
          setParams((previous) => {
            previous.set("search", "mobile");
            return previous;
          });
        }}
      >
        Search
      </button>
    </>
  );
}

function start(initial: string, basename = "/") {
  const router = createMemoryRouter(
    [
      {
        path: "/orders",
        element: (
          <>
            <Filters />
            <Suspense fallback={null}>
              <Slow />
            </Suspense>
          </>
        ),
      },
    ],
    { initialEntries: [initial], basename },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("a second filter change builds on the first before it has rendered (#666)", async () => {
  const router = start("/orders?lang=ar&page=2");
  fireEvent.click(screen.getByRole("button", { name: "Status" }));
  // The router has the first change; the page has not rendered it yet.
  await Promise.resolve();
  expect(router.state.location.search).toContain("status=open");
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await Promise.resolve();
  const search = new URLSearchParams(router.state.location.search);
  expect(search.get("status")).toBe("open");
  expect(search.get("search")).toBe("mobile");
  expect(search.get("lang")).toBe("ar");
  expect(search.get("page")).toBe("2");
});

it("does the same under a language basename (#666)", async () => {
  const router = start("/ru/orders?page=2", "/ru");
  fireEvent.click(screen.getByRole("button", { name: "Status" }));
  await Promise.resolve();
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await Promise.resolve();
  expect(router.state.location.pathname).toBe("/ru/orders");
  const search = new URLSearchParams(router.state.location.search);
  expect(search.get("status")).toBe("open");
  expect(search.get("search")).toBe("mobile");
  expect(search.get("page")).toBe("2");
});

it("a page's sort change keeps a filter change that has not rendered (#666)", async () => {
  const router = start("/orders?after=abc");
  fireEvent.click(screen.getByRole("button", { name: "Status" }));
  await Promise.resolve();
  fireEvent.click(screen.getByRole("button", { name: "Sort" }));
  await Promise.resolve();
  const search = new URLSearchParams(router.state.location.search);
  expect(search.get("status")).toBe("open");
  expect(search.get("sort")).toBe("created");
  expect(search.get("dir")).toBe("asc");
  expect(search.has("after")).toBe(false);
});

it("builds on a change whose loader is still running (#666)", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/orders",
        // The first change's loader never finishes: the router keeps it pending.
        loader: ({ request }) =>
          new URL(request.url).searchParams.has("status") ? never : null,
        element: <Filters />,
      },
    ],
    { initialEntries: ["/orders?page=2"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(await screen.findByRole("button", { name: "Status" }));
  await Promise.resolve();
  expect(router.state.navigation.location?.search).toContain("status=open");
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await Promise.resolve();
  const search = new URLSearchParams(router.state.navigation.location?.search);
  expect(search.get("status")).toBe("open");
  expect(search.get("search")).toBe("mobile");
  expect(search.get("page")).toBe("2");
});

it("ignores a pending navigation to another page (#666)", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/orders",
        element: (
          <>
            <Filters />
            <Link to="/other?unrelated=1">Other page</Link>
            <Suspense fallback={null}>
              <Slow />
            </Suspense>
          </>
        ),
      },
      // Its loader never finishes, so the old page stays on screen.
      { path: "/other", loader: () => never, element: null },
    ],
    { initialEntries: ["/orders?page=2"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("button", { name: "Status" }));
  await Promise.resolve();
  fireEvent.click(screen.getByRole("link", { name: "Other page" }));
  await Promise.resolve();
  expect(router.state.navigation.location?.pathname).toBe("/other");
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await Promise.resolve();
  expect(router.state.location.pathname).toBe("/orders");
  const search = new URLSearchParams(router.state.location.search);
  expect(search.get("status")).toBe("open");
  expect(search.get("search")).toBe("mobile");
  expect(search.has("unrelated")).toBe(false);
});
