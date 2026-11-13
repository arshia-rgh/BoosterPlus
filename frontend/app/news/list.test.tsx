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
import { Articles, NewArticleLink } from "./list";
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => ({
    data: path.startsWith("/admin/catalog")
      ? { games: [], next: "" }
      : { items: [], next: "" },
    error: null,
    loading: false,
    reload: vi.fn(),
  }),
}));
// jsdom has no modal dialog; ListFilters opens its Filters dialog with it.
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
});
it("restores the title search and author filter through history while keeping newer typing", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    {
      initialEntries: ["/admin/news?q=First&author=Writer"],
    },
  );
  render(<RouterProvider router={router} />);
  const title = screen.getByLabelText("Search article title or reference");
  // Applied filters are chips (§6.9 ListFilters).
  expect(
    screen.getByRole("button", { name: "Remove author filter: Writer" }),
  ).toBeInTheDocument();
  fireEvent.change(title, { target: { value: "Second" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=Second&author=Writer");
  });
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  const filters = screen.getByRole("dialog", { name: "Filter articles" });
  expect(within(filters).getByLabelText("Author")).toHaveValue("Writer");
  fireEvent.change(within(filters).getByLabelText("Author"), {
    target: { value: "Editor" },
  });
  fireEvent.change(within(filters).getByLabelText("Article state"), {
    target: { value: "published" },
  });
  fireEvent.click(
    within(filters).getByRole("button", { name: "Apply filters" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe(
      "?q=Second&author=Editor&state=published",
    );
  });
  await act(async () => {
    await router.navigate(-1);
  });
  expect(title).toHaveValue("Second");
  expect(
    screen.getByRole("button", { name: "Remove author filter: Writer" }),
  ).toBeInTheDocument();
  await act(async () => {
    await router.navigate(-1);
  });
  expect(title).toHaveValue("First");
  await act(async () => {
    await router.navigate(2);
  });
  expect(title).toHaveValue("Second");
  expect(
    screen.getByRole("button", {
      name: "Remove article state filter: Published",
    }),
  ).toBeInTheDocument();
});

it("shows Clear all only for applied filters and keeps inline creation guarded", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/admin/news",
        element: (
          <>
            <NewArticleLink />
            <Articles />
          </>
        ),
      },
    ],
    { initialEntries: ["/admin/news"] },
  );
  render(<RouterProvider router={router} />);
  // Clear all appears only once a filter is applied (§6.9 ListFilters).
  expect(
    screen.queryByRole("button", { name: "Clear all" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search article title or reference"), {
    target: { value: "Sent" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=Sent");
  });
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  // Clear all returns focus to Filters once the chips are gone.
  await waitFor(() => {
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveFocus();
  });
  expect(
    screen.getByLabelText("Search article title or reference"),
  ).toHaveValue("");
  // The page header's primary action opens the panel through the URL.
  fireEvent.click(screen.getByRole("link", { name: "New article draft" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?new=1");
  });
  expect(
    screen.getByRole("heading", { name: "Create an article" }),
  ).toHaveFocus();
  expect(
    screen.getByRole("link", { name: "New article draft" }),
  ).toHaveAttribute("aria-disabled", "true");
  fireEvent.change(screen.getByLabelText("New article title"), {
    target: { value: "Keep this private draft" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel new article" }));
  expect(
    await screen.findByRole("heading", { name: "Discard this new article?" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Keep new article" }));
  expect(screen.getByLabelText("New article title")).toHaveValue(
    "Keep this private draft",
  );
});
