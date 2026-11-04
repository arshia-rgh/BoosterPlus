import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { Articles } from "./list";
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
it("restores title and author filters through history while preserving unrelated unsaved typing", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    {
      initialEntries: ["/admin/news?q=First&author=Writer"],
    },
  );
  render(<RouterProvider router={router} />);
  const title = screen.getByLabelText("Search article title or reference");
  const author = screen.getByLabelText("Author filter");
  fireEvent.change(title, { target: { value: "Second" } });
  fireEvent.change(author, { target: { value: "Editor" } });
  const quickSearch = title.closest(".compact-filter-search");
  if (!(quickSearch instanceof HTMLElement))
    throw new Error("Article quick search missing");
  fireEvent.click(
    within(quickSearch).getByRole("button", { name: "Search articles" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=Second&author=Editor");
  });
  await act(async () => {
    await router.navigate(-1);
  });
  expect(title).toHaveValue("First");
  expect(author).toHaveValue("Writer");
  await act(async () => {
    await router.navigate(1);
  });
  expect(title).toHaveValue("Second");
  expect(author).toHaveValue("Editor");
  fireEvent.change(title, { target: { value: "Unsubmitted title" } });
  fireEvent.change(author, { target: { value: "Unsubmitted author" } });
  fireEvent.change(screen.getByLabelText("Article state"), {
    target: { value: "published" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toContain("state=published");
  });
  expect(title).toHaveValue("Unsubmitted title");
  expect(author).toHaveValue("Unsubmitted author");
});

it("keeps draft author and search through disclosure close and applies them together from the adjacent submit", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    { initialEntries: ["/admin/news?q=Saved&author=Writer&after=cursor"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  const details = container.querySelector("details");
  const summary = details?.querySelector("summary");
  if (!details || !summary) throw new Error("Article filters missing");
  expect(details.open).toBe(false);
  fireEvent.click(summary);
  fireEvent.change(screen.getByLabelText("Author filter"), {
    target: { value: "Unsent author" },
  });
  fireEvent.change(screen.getByLabelText("Search article title or reference"), {
    target: { value: "Unsent title" },
  });
  fireEvent.change(screen.getByLabelText("Article state"), {
    target: { value: "draft" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe(
      "?q=Saved&author=Writer&state=draft",
    );
  });
  fireEvent.click(summary);
  expect(
    screen.getByRole("list", { name: "Applied article filters" }),
  ).toHaveTextContent("Author: Writer");
  expect(
    screen.getByRole("list", { name: "Applied article filters" }),
  ).not.toHaveTextContent("Unsent author");
  fireEvent.click(summary);
  expect(screen.getByLabelText("Author filter")).toHaveValue("Unsent author");
  const adjacent = container.querySelector<HTMLButtonElement>(
    ".news-author-filter button",
  );
  if (!adjacent) throw new Error("Author submit missing");
  expect(adjacent.form).toBe(
    screen.getByLabelText("Search article title or reference").closest("form"),
  );
  fireEvent.click(adjacent);
  await waitFor(() => {
    expect(router.state.location.search).toBe(
      "?q=Unsent+title&state=draft&author=Unsent+author",
    );
  });
  expect(
    screen.queryByText(/Search text or author edits are not applied yet/),
  ).not.toBeInTheDocument();
});
it("shows Clear only for applied or draft filters and keeps inline creation guarded", async () => {
  const router = createMemoryRouter(
    [{ path: "/admin/news", element: <Articles /> }],
    { initialEntries: ["/admin/news"] },
  );
  render(<RouterProvider router={router} />);
  expect(
    screen.queryByRole("button", { name: "Clear article filters" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search article title or reference"), {
    target: { value: "Unsent" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Clear article filters" }),
  );
  expect(
    screen.getByLabelText("Search article title or reference"),
  ).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "New article draft" }));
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
