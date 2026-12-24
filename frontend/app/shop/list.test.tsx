import { PageHeader, PageTitleProvider } from "../ui/page-header";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { NewProductLink, ShopProducts } from "./list";
import { useResource } from "../orders/resource";
import { post } from "../identity/api";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      path === "/admin/shop/price-sync"
        ? {
            interval_minutes: 15,
            automatic: [],
            automatic_count: 0,
            last_success_at: null,
            configured: true,
            last_run: null,
            next_check_at: null,
            attention_count: 0,
            attention: [],
            repriced: [],
          }
        : path.startsWith("/admin/catalog")
          ? {
              games: [
                { id: "game-a", name: "Game A", archived: false },
                { id: "game-b", name: "Game B", archived: false },
              ],
              next: "",
            }
          : {
              items: [
                {
                  id: "item-a",
                  title: "Named item",
                  game: "Game A",
                  state: "draft",
                  version: 1,
                  updated_at: "2026-10-20T10:00:00Z",
                },
              ],
              next: "",
            },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
});
afterEach(() => vi.clearAllMocks());
/** Chooses a game in the filter card; a select applies as it changes. */
function applyGame(value: string) {
  fireEvent.change(screen.getByLabelText("Filter by game"), {
    target: { value },
  });
}
/** Applies the typed search (Enter in the search field). */
function search() {
  fireEvent.submit(screen.getByRole("search", { name: "Filter products" }));
}
function mount() {
  const router = createMemoryRouter(
    [
      {
        path: "/admin/shop",
        element: (
          <>
            <NewProductLink />
            <ShopProducts />
          </>
        ),
      },
      { path: "/admin/shop/:id", element: <h1>Product editor destination</h1> },
    ],
    { initialEntries: ["/admin/shop?state=draft&after=old-cursor"] },
  );
  return { ...render(<RouterProvider router={router} />), router };
}
it("applies game and search filters before pagination and retains named return context", async () => {
  const { router } = mount();
  applyGame("game-b");
  await waitFor(() => {
    expect(router.state.location.search).toBe("?state=draft&game=game-b");
  });
  fireEvent.change(
    screen.getByLabelText("Search products by title or reference"),
    { target: { value: "Named" } },
  );
  search();
  fireEvent.click(screen.getByRole("link", { name: "Named item" }));
  await screen.findByText("Product editor destination");
  expect(router.state.location.state).toEqual({
    shopSearch: "q=Named&state=draft&game=game-b",
  });
});
it("guards cancellation and route departure while creating a new product", async () => {
  mount();
  fireEvent.click(screen.getByRole("link", { name: "New product draft" }));
  fireEvent.change(screen.getByLabelText("New product title"), {
    target: { value: "Unsaved new item" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel new product" }));
  expect(await screen.findByRole("alert")).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Keep new product" }));
  fireEvent.click(screen.getByRole("link", { name: "Named item" }));
  expect(await screen.findByText("Discard this new product?")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Discard new product" }));
  await screen.findByText("Product editor destination");
  expect(post).not.toHaveBeenCalled();
});
it("creates only a private draft and enters its named editor without a discard prompt", async () => {
  mount();
  fireEvent.click(screen.getByRole("link", { name: "New product draft" }));
  fireEvent.change(screen.getByLabelText("Product game"), {
    target: { value: "game-a" },
  });
  fireEvent.change(screen.getByLabelText("New product title"), {
    target: { value: "New item" },
  });
  vi.mocked(post).mockResolvedValue({ id: "new-product" });
  fireEvent.click(screen.getByRole("button", { name: "Create product draft" }));
  await screen.findByText("Product editor destination");
  expect(post).toHaveBeenCalledWith(
    "/admin/shop/products",
    expect.objectContaining({
      game_id: "game-a",
      definition: expect.objectContaining({
        title: "New item",
        reviewed: false,
        variants: [],
      }) as unknown,
    }),
    expect.anything(),
  );
});

it("restores committed search through browser history and applies a typed search with another filter (#640)", async () => {
  const { router } = mount();
  const input = screen.getByLabelText("Search products by title or reference");
  fireEvent.change(input, { target: { value: "First item" } });
  search();
  await waitFor(() => {
    expect(router.state.location.search).toContain("q=First+item");
  });
  fireEvent.change(input, { target: { value: "Second item" } });
  search();
  await waitFor(() => {
    expect(router.state.location.search).toContain("q=Second+item");
  });
  await act(async () => {
    await router.navigate(-1);
  });
  expect(input).toHaveValue("First item");
  await act(async () => {
    await router.navigate(1);
  });
  expect(input).toHaveValue("Second item");
  fireEvent.change(input, { target: { value: "Unsubmitted draft" } });
  applyGame("game-b");
  await waitFor(() => {
    expect(router.state.location.search).toContain("game=game-b");
  });
  // The typing is kept and applies with the filter, so the field matches.
  expect(router.state.location.search).toContain("q=Unsubmitted+draft");
  expect(input).toHaveValue("Unsubmitted draft");
});

it("lists products as table rows, one link per row, with state and delivery", () => {
  mount();
  const table = screen.getByRole("table", { name: "Shop products" });
  const row = screen.getByRole("link", { name: "Named item" }).closest("tr");
  expect(row).not.toBeNull();
  expect(table).toContainElement(row);
  expect(row).toHaveTextContent("Game A");
  expect(row).toHaveTextContent("Manual delivery");
  expect(row).toHaveTextContent("Draft");
  // One page: no Previous/Next pager (StaffPager).
  expect(
    screen.queryByRole("navigation", { name: "Product pages" }),
  ).toBeNull();
});

it("marks a live row's Add a discount link as an edit entry (R-088)", () => {
  const base = vi.mocked(useResource).getMockImplementation();
  if (!base) throw new Error("useResource mock missing");
  vi.mocked(useResource).mockImplementation((path, schema) => {
    const result = base(path, schema);
    return path.startsWith("/admin/shop/products")
      ? {
          ...result,
          data: {
            items: [
              {
                id: "item-a",
                title: "Named item",
                game: "Game A",
                state: "published",
                version: 1,
                updated_at: "2026-10-20T10:00:00Z",
              },
            ],
            next: "",
          },
        }
      : result;
  });
  try {
    mount();
    const link = screen.getByRole("link", { name: "Add a discount" });
    expect(link).toHaveAttribute("data-edit-entry");
    expect(link).toHaveAttribute(
      "href",
      "/admin/discounts/new?kind=shop_product&ref=item-a",
    );
  } finally {
    vi.mocked(useResource).mockImplementation(base);
  }
});
it("keeps Previous and Refresh on an empty later page", async () => {
  const reload = vi.fn();
  const base = vi.mocked(useResource).getMockImplementation();
  vi.mocked(useResource).mockImplementation((path, ...rest) =>
    path.startsWith("/admin/shop/products?after=")
      ? { data: { items: [], next: "" }, error: null, loading: false, reload }
      : path.startsWith("/admin/shop/products")
        ? {
            data: {
              items: [
                {
                  id: "item-a",
                  title: "Named item",
                  game: "Game A",
                  state: "draft",
                  version: 1,
                  updated_at: "2026-10-20T10:00:00Z",
                },
              ],
              next: "page-2",
            },
            error: null,
            loading: false,
            reload,
          }
        : // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          base!(path, ...rest),
  );
  const router = createMemoryRouter(
    [
      {
        path: "/admin/shop",
        element: (
          <PageTitleProvider>
            <PageHeader title="Shop products" afterSlot />
            <ShopProducts />
          </PageTitleProvider>
        ),
      },
    ],
    { initialEntries: ["/admin/shop"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("link", { name: "Next" }));
  expect(await screen.findByText("No more products")).toBeVisible();
  // No card heading sits above the list, so its empty states follow the h1.
  expect(
    screen.getByRole("heading", { name: "No more products", level: 2 }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Previous" })).toBeVisible();
  // Staff refresh sits in the page header (DESIGN §8.5).
  const refresh = screen.getByRole("button", { name: "Refresh products" });
  expect(refresh.closest(".page-heading-actions")).not.toBeNull();
  fireEvent.click(refresh);
  expect(reload).toHaveBeenCalled();
});
it("offers New product draft inside the empty block when there are no products", () => {
  const base = vi.mocked(useResource).getMockImplementation();
  vi.mocked(useResource).mockImplementation((path, ...rest) =>
    path.startsWith("/admin/shop/products")
      ? {
          data: { items: [], next: "" },
          error: null,
          loading: false,
          reload: vi.fn(),
        }
      : // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        base!(path, ...rest),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/shop", element: <ShopProducts /> }],
    { initialEntries: ["/admin/shop"] },
  );
  render(<RouterProvider router={router} />);
  const empty = screen
    .getByRole("heading", { name: "No products yet", level: 2 })
    .closest(".staff-empty");
  expect(empty).not.toBeNull();
  // Below 768 px a draft can't be made, so the line that offers one goes (#930).
  expect(
    screen
      .getByText(/Create your first private draft/)
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(
    within(empty as HTMLElement).getByRole("link", {
      name: "New product draft",
    }),
  ).toHaveAttribute("data-variant", "secondary");
});
it("draws the filtered empty state as a level-2 heading under the page title", () => {
  const base = vi.mocked(useResource).getMockImplementation();
  vi.mocked(useResource).mockImplementation((path, ...rest) =>
    path.startsWith("/admin/shop/products")
      ? {
          data: { items: [], next: "" },
          error: null,
          loading: false,
          reload: vi.fn(),
        }
      : // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
        base!(path, ...rest),
  );
  const router = createMemoryRouter(
    [{ path: "/admin/shop", element: <ShopProducts /> }],
    { initialEntries: ["/admin/shop?q=nothing"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    screen.getByRole("heading", {
      name: "No products match these filters",
      level: 2,
    }),
  ).toBeVisible();
});
it("releases a held leave when the create dialog is suspended below 768", async () => {
  let wide = true;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return wide;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_: string, listener: () => void) => {
      listeners.delete(listener);
    },
  }));
  try {
    const { router } = mount();
    fireEvent.click(screen.getByRole("link", { name: "New product draft" }));
    fireEvent.change(screen.getByLabelText("New product title"), {
      target: { value: "Unsaved new item" },
    });
    fireEvent.click(screen.getByRole("link", { name: "Named item" }));
    expect(await screen.findByText("Discard this new product?")).toBeVisible();
    act(() => {
      wide = false;
      listeners.forEach((listener) => {
        listener();
      });
    });
    await waitFor(() => {
      expect(screen.queryByText("Discard this new product?")).toBeNull();
    });
    expect(router.state.location.pathname).toBe("/admin/shop");
    // Not stuck: the next navigation goes through.
    fireEvent.click(screen.getByRole("link", { name: "Named item" }));
    await screen.findByText("Product editor destination");
  } finally {
    vi.unstubAllGlobals();
  }
});
it("never opens the create dialog below 768, even from ?new=1 (R-088)", () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  try {
    const router = createMemoryRouter(
      [{ path: "/admin/shop", element: <ShopProducts /> }],
      { initialEntries: ["/admin/shop?new=1"] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      document.querySelector<HTMLDialogElement>("dialog.shop-create")?.open,
    ).toBe(false);
    expect(
      screen.getByRole("search", { name: "Filter products" }),
    ).toBeInTheDocument();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("opens the create panel from the page action's URL and keeps it across filters", async () => {
  const { router } = mount();
  const action = screen.getByRole("link", { name: "New product draft" });
  expect(action).not.toHaveAttribute("aria-disabled");
  fireEvent.click(action);
  await waitFor(() => {
    expect(router.state.location.search).toContain("new=1");
  });
  expect(
    await screen.findByRole("heading", { name: "New private draft" }),
  ).toHaveFocus();
  expect(
    screen.getByRole("link", { name: "New product draft" }),
  ).toHaveAttribute("aria-disabled", "true");
  applyGame("game-b");
  await waitFor(() => {
    expect(router.state.location.search).toBe("?state=draft&game=game-b&new=1");
  });
  expect(screen.getByLabelText("New product title")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Cancel new product" }));
  await waitFor(() => {
    expect(router.state.location.search).not.toContain("new=");
  });
  expect(screen.queryByLabelText("New product title")).toBeNull();
});

it("keeps the game filter unavailable while games load or fail, as on main", () => {
  const base = vi.mocked(useResource).getMockImplementation();
  if (!base) throw new Error("useResource mock missing");
  vi.mocked(useResource).mockImplementation((path, ...rest) =>
    path.startsWith("/admin/catalog")
      ? { data: null, error: null, loading: true, reload: vi.fn() }
      : base(path, ...rest),
  );
  try {
    mount();
    expect(screen.getByLabelText("Filter by game")).toBeDisabled();
  } finally {
    vi.mocked(useResource).mockImplementation(base);
  }
});
