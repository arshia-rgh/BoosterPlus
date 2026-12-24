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
// jsdom has no modal dialog.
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
it("applies the search on Enter and each select at once, and follows history", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    { initialEntries: ["/admin/news?q=First&after=next&lang=ar"] },
  );
  render(<RouterProvider router={router} />);
  const title = screen.getByLabelText("Search article title or reference");
  const form = screen.getByRole("search", { name: "Filter articles" });
  fireEvent.change(title, { target: { value: "Second" } });
  fireEvent.submit(form);
  // A filter returns to the first page and keeps the page's language.
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=Second&lang=ar");
  });
  fireEvent.change(screen.getByLabelText("Article state"), {
    target: { value: "scheduled" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe(
      "?q=Second&lang=ar&state=scheduled",
    );
  });
  await act(async () => {
    await router.navigate(-2);
  });
  expect(title).toHaveValue("First");
  expect(screen.getByLabelText("Article state")).toHaveValue("");
});

it("offers to clear the filters only when some apply", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    { initialEntries: ["/admin/news?state=draft&kind=guide"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    screen.getByRole("heading", { name: "No articles found" }),
  ).toBeVisible();
  // A phone can't make a draft, so its sentence doesn't offer one (#930).
  expect(
    screen.getByText(/create a private draft/).closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(
    screen
      .getByText("No articles match these filters.")
      .closest("[data-phone-only]"),
  ).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  expect(
    screen.getByRole("heading", { name: "No articles yet" }),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
});

it("creates in a dialog that asks before typing is discarded", async () => {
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
  const [open] = screen.getAllByRole("link", { name: "New article draft" });
  if (!open) throw new Error("New article link missing");
  fireEvent.click(open);
  await waitFor(() => {
    expect(router.state.location.search).toBe("?new=1");
  });
  const dialog = screen.getByRole("dialog", { name: "Create an article" });
  expect(
    within(dialog).getByRole("heading", { name: "Create an article" }),
  ).toHaveFocus();
  expect(open).toHaveAttribute("aria-disabled", "true");
  fireEvent.change(within(dialog).getByLabelText("New article title"), {
    target: { value: "Keep this private draft" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Cancel new article" }),
  );
  const ask = await screen.findByRole("alertdialog", {
    name: "Discard this new article?",
  });
  fireEvent.click(
    within(ask).getByRole("button", { name: "Keep new article" }),
  );
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(within(dialog).getByLabelText("New article title")).toHaveValue(
    "Keep this private draft",
  );
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Cancel new article" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Discard new article" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("asks before browser Back throws away a new article", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    { initialEntries: ["/admin/news", "/admin/news?new=1"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.change(await screen.findByLabelText("New article title"), {
    target: { value: "Keep this private draft" },
  });
  await act(() => router.navigate(-1));
  fireEvent.click(
    await screen.findByRole("button", { name: "Keep new article" }),
  );
  expect(router.state.location.search).toBe("?new=1");
  expect(screen.getByLabelText("New article title")).toHaveValue(
    "Keep this private draft",
  );
  await act(() => router.navigate(-1));
  fireEvent.click(
    await screen.findByRole("button", { name: "Discard new article" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe("");
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});
