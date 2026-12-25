import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { GameShop } from "./public";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});

function mount(search = "") {
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/filters")
      ? { regions: ["Global", "Indonesia"], categories: ["Diamonds", "Passes"] }
      : { items: [], next: "page-two" },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/shop",
        element: <GameShop />,
        loader: () => ({
          slug: "fixture",
          configuration: {
            discovery: { capabilities: [{ service: "shop", state: "active" }] },
          },
          paused: false,
        }),
      },
    ],
    { initialEntries: ["/games/fixture/shop" + search] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
it("defaults to ascending diamonds and applies a sort change with the filters, clearing the old cursor", async () => {
  const router = mount("?after=old&q=Diamonds&region=Global&method=id");
  const sort = await screen.findByLabelText("Sort", { exact: true });
  expect(sort).toHaveValue("diamonds_asc");
  fireEvent.change(sort, { target: { value: "price_asc" } });
  await waitFor(() => {
    expect(router.state.location.search).toContain("sort=price_asc");
  });
  const query = new URLSearchParams(router.state.location.search);
  expect(query.get("q")).toBe("Diamonds");
  expect(query.get("region")).toBe("Global");
  expect(query.get("method")).toBe("id");
  expect(query.has("after")).toBe(false);
  // The next-page link comes from the list reloaded for the new search, which
  // can land after the URL changes when the whole suite runs in parallel.
  await waitFor(() => {
    expect(screen.getByRole("link", { name: "Next products" })).toHaveAttribute(
      "href",
      expect.stringContaining("sort=price_asc"),
    );
  });
});
it("offers no code delivery, and an old link to it opens the shop without that filter (#1044)", async () => {
  mount("?method=code&after=old&region=Global");
  const method = await screen.findByLabelText("Delivery method");
  expect(method).toHaveValue("");
  expect(
    [...method.querySelectorAll("option")].map((option) => option.value),
  ).toEqual(["", "id", "account", "manual"]);
  expect(screen.getByLabelText("Region")).toHaveValue("Global");
  const lists = vi
    .mocked(useResource)
    .mock.calls.map(([path]) => path)
    .filter((path) => path.includes("/shop?"));
  expect(new Set(lists)).toEqual(
    new Set(["/games/fixture/shop?region=Global"]),
  );
  expect(screen.getByRole("link", { name: "Next products" })).toHaveAttribute(
    "href",
    "/games/fixture/shop?region=Global&after=page-two",
  );
});
it.each(["diamonds_desc", "price_asc", "price_desc"])(
  "restores %s from the URL and returns to the default sort",
  async (sort) => {
    const router = mount("?sort=" + sort + "&region=Indonesia");
    const select = await screen.findByLabelText("Sort", { exact: true });
    expect(select).toHaveValue(sort);
    expect(screen.getByLabelText("Region")).toHaveValue("Indonesia");
    // Clear filters (the empty state) resets the filters, not the order,
    // and drops search text that was typed but never searched (#561).
    fireEvent.change(screen.getByLabelText("Search shop"), {
      target: { value: "abc" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Region")).toHaveValue("");
    });
    // Focus stays in the filters, not lost with the button (#561).
    expect(screen.getByLabelText("Search shop")).toHaveFocus();
    expect(screen.getByLabelText("Search shop")).toHaveValue("");
    expect(new URLSearchParams(router.state.location.search).get("sort")).toBe(
      sort,
    );
    // The default order leaves the URL clean.
    fireEvent.change(select, { target: { value: "diamonds_asc" } });
    await waitFor(() => {
      expect(
        new URLSearchParams(router.state.location.search).has("sort"),
      ).toBe(false);
    });
    expect(select).toHaveValue("diamonds_asc");
  },
);

it("filters by product type and searches on submit (canvas Shop board)", async () => {
  const router = mount();
  fireEvent.click(await screen.findByRole("button", { name: "Passes" }));
  await waitFor(() => {
    expect(
      new URLSearchParams(router.state.location.search).get("category"),
    ).toBe("Passes");
  });
  const search = screen.getByRole("searchbox", { name: "Search shop" });
  fireEvent.change(search, { target: { value: "weekly" } });
  fireEvent.submit(screen.getByRole("search", { name: "Shop filters" }));
  await waitFor(() => {
    expect(new URLSearchParams(router.state.location.search).get("q")).toBe(
      "weekly",
    );
  });
  expect(
    new URLSearchParams(router.state.location.search).get("category"),
  ).toBe("Passes");
  expect(
    screen.getByRole("heading", { name: "No matching products" }),
  ).toBeInTheDocument();
});

it("keeps a failed filter-options read quiet: a note above the filters with a text button (R-067)", async () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/filters") ? null : { items: [], next: "" },
    loading: false,
    error: path.endsWith("/filters") ? new Error("unavailable") : null,
    reload: path.endsWith("/filters") ? reload : vi.fn(),
  }));
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/shop",
        element: <GameShop />,
        loader: () => ({
          slug: "fixture",
          configuration: {
            discovery: { capabilities: [{ service: "shop", state: "active" }] },
          },
          paused: false,
        }),
      },
    ],
    { initialEntries: ["/games/fixture/shop"] },
  );
  const view = render(<RouterProvider router={router} />);
  const note = await screen.findByText(/Filters didn’t load/);
  // A text button, not a primary, and no alert above the products.
  const retry = screen.getByRole("button", { name: "Try again" });
  expect(retry).toHaveClass("list-text-button");
  expect(
    screen.queryByRole("button", { name: /Retry filter options/ }),
  ).toBeNull();
  expect(view.container.querySelector(".error-notice")).toBeNull();
  // The note comes before the filters, and the support code waits behind
  // "Details".
  const filters = screen.getByRole("search", { name: "Shop filters" });
  expect(
    note.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Details" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  fireEvent.click(retry);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("sweeps over the picture and every line of four loading cards (#963)", async () => {
  vi.mocked(useResource).mockImplementation(() => ({
    data: null,
    loading: true,
    error: null,
    reload: vi.fn(),
  }));
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/shop",
        element: <GameShop />,
        loader: () => ({
          slug: "fixture",
          configuration: {
            discovery: { capabilities: [{ service: "shop", state: "active" }] },
          },
          paused: false,
        }),
      },
    ],
    { initialEntries: ["/games/fixture/shop"] },
  );
  const view = render(<RouterProvider router={router} />);
  await screen.findByText("Loading available products…");
  // jsdom has no stylesheet: the words in the bars only hold the place, and
  // a real card has its square picture box before the picture loads.
  const css = readFileSync("app/shop/shop-board.css", "utf8");
  expect(css).toMatch(
    /\.shop-tile-skeleton \.skeleton > span \{\s*visibility: hidden;/,
  );
  expect(css).toMatch(
    /\.shop-tile-media:has\(\.shop-item-picture\) \{\s*aspect-ratio: 1;/,
  );
  const cards = view.container.querySelectorAll(".shop-tile-skeleton");
  expect(cards).toHaveLength(4);
  for (const card of cards) {
    // Screen readers hear "Loading available products…" only.
    expect(card).toHaveAttribute("aria-hidden", "true");
    // The shared bar (its sweep stops by itself): picture, title, delivery
    // method, price and "View details", in the real card's rows.
    for (const place of [
      ".shop-tile-media",
      ".shop-tile-title",
      ".shop-tile-body > p",
      ".game-money > strong",
      ".shop-tile-cta",
    ])
      expect(card.querySelectorAll(`${place} > .skeleton`)).toHaveLength(1);
  }
});
