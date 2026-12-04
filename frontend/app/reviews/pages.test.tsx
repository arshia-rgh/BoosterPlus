import "../../tests/dialog";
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
import { useResource } from "../orders/resource";
import { ReviewList, ReviewDetail } from "./pages";
import { PageDocumentTitle, PageTitleProvider } from "../ui/page-header";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
it("preserves filtered return and moderation draft through local review sections", async () => {
  const review = {
    id: "review-one",
    order_id: "order-one",
    version: 1,
    game: "Fixture game",
    slug: "fixture",
    state: "pending",
    rating: 4,
    created_at: "2026-09-28T00:00:00Z",
    updated_at: "2026-09-28T00:00:00Z",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("history")
      ? { revisions: [] }
      : path.startsWith("/admin/reviews?")
        ? { items: [review], next: "" }
        : {
            review,
            body: "Customer feedback",
            answers: {},
            policy: {
              release_id: "release",
              policy: {
                content: "Accepted fixture policy",
                fields: [],
                rules: [],
              },
              references: [],
            },
            response: "",
          },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  const router = createMemoryRouter(
    [
      { path: "/admin/reviews", element: <ReviewList admin /> },
      { path: "/admin/reviews/:id", element: <ReviewDetail admin /> },
    ],
    { initialEntries: ["/admin/reviews?state=pending&after=cursor"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("link", { name: /Fixture game/ }));
  await screen.findByLabelText("Internal moderation explanation");
  fireEvent.change(screen.getByLabelText("Internal moderation explanation"), {
    target: { value: "Private pending explanation" },
  });
  fireEvent.click(screen.getByRole("link", { name: "History" }));
  await screen.findByRole("heading", { name: "Review revision history" });
  expect(
    screen.getByRole("region", { name: "Review review-one" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Overview & moderation" }));
  expect(
    await screen.findByLabelText("Internal moderation explanation"),
  ).toHaveValue("Private pending explanation");
  // Round 14 (S4): one way back. On admin it is the breadcrumb (with the
  // list's filter, admin/shell.test.tsx); the record adds no second link,
  // and Refresh is quiet in the meta line.
  expect(
    screen.queryByRole("link", { name: /Back to review list/ }),
  ).not.toBeInTheDocument();
  expect(
    document.querySelector(".record-status button[data-variant=quiet]"),
  ).toHaveTextContent("Refresh review");
  void router.navigate("/admin/reviews?state=pending&after=cursor");
  await screen.findByText("Leave without saving these changes?");
  // The dialog's button can become accessible a moment after its text when
  // the whole suite runs in parallel.
  fireEvent.click(
    await screen.findByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe("?state=pending&after=cursor");
  });
});
it("hides but retains moderation drafts during failed refresh and requires explicit newer-revision replacement", async () => {
  const row = {
    review: {
      id: "review-one",
      order_id: "order",
      version: 1,
      game: "Fixture",
      slug: "fixture",
      state: "pending",
      rating: 4,
      created_at: "2026-09-28T00:00:00Z",
      updated_at: "2026-09-28T00:00:00Z",
    },
    body: "Feedback",
    answers: {},
    policy: {
      release_id: "release",
      policy: { content: "Policy", fields: [], rules: [] },
      references: [],
    },
    response: "",
  };
  let failed = false,
    newer = false;
  vi.mocked(useResource).mockImplementation((path) => ({
    data: failed
      ? null
      : path.includes("history")
        ? { revisions: [] }
        : { ...row, review: { ...row.review, version: newer ? 2 : 1 } },
    error: failed ? new Error("Connection interrupted") : null,
    loading: false,
    reload: vi.fn(),
  }));
  const router = createMemoryRouter(
    [{ path: "/admin/reviews/:id", element: <ReviewDetail admin /> }],
    { initialEntries: ["/admin/reviews/review-one"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.change(
    await screen.findByLabelText("Internal moderation explanation"),
    { target: { value: "Preserved note" } },
  );
  failed = true;
  await act(async () => {
    await router.navigate("/admin/reviews/review-one?section=history");
  });
  expect(
    screen.getByLabelText("Internal moderation explanation"),
  ).not.toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  failed = false;
  newer = true;
  await act(async () => {
    await router.navigate("/admin/reviews/review-one?section=overview");
  });
  await screen.findByText(/This review has a newer revision/);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(screen.getByLabelText("Internal moderation explanation")).toHaveValue(
    "Preserved note",
  );
  expect(
    screen.getByLabelText("Internal moderation explanation"),
  ).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard moderation draft and load current review",
    }),
  );
  expect(screen.getByLabelText("Internal moderation explanation")).toHaveValue(
    "",
  );
});
it("lists the moderation queue as a table with status views, staff tones and record actions", () => {
  const pending = {
    id: "review-one",
    order_id: "order-reference",
    version: 3,
    game: "Fixture game",
    slug: "fixture",
    state: "pending",
    rating: 2,
    created_at: "2026-09-28T00:00:00Z",
    updated_at: "2026-09-28T00:00:00Z",
  };
  vi.mocked(useResource).mockImplementation(() => ({
    data: {
      items: [pending, { ...pending, id: "review-two", state: "hidden" }],
      next: "next-cursor",
    },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  const router = createMemoryRouter(
    [{ path: "/admin/reviews", element: <ReviewList admin /> }],
    { initialEntries: ["/admin/reviews"] },
  );
  render(<RouterProvider router={router} />);
  // No state parameter is the pending queue.
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toBe(
    "/admin/reviews?after=&state=pending",
  );
  expect(
    screen.getByRole("link", { name: "Pending moderation" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "All reviews" })).toHaveAttribute(
    "href",
    "/admin/reviews?state=",
  );
  const link = screen.getByRole("link", {
    name: "Fixture game · 2/5 · Pending moderation",
  });
  expect(link).toHaveAttribute("href", "/admin/reviews/review-one");
  const row = link.closest("tr") as HTMLElement;
  expect(within(row).getAllByRole("link")).toHaveLength(1);
  expect(within(row).getByText("Pending moderation")).toHaveAttribute(
    "data-tone",
    "action",
  );
  const hidden = screen
    .getByRole("link", { name: /Hidden after moderation/ })
    .closest("tr") as HTMLElement;
  expect(within(hidden).getByText("Hidden after moderation")).toHaveAttribute(
    "data-tone",
    "closed",
  );
  fireEvent.click(
    within(row).getByRole("button", {
      name: "Actions for review of Fixture game, 2 of 5",
    }),
  );
  expect(
    within(row).getByRole("link", { name: "Revision history" }),
  ).toHaveAttribute("href", "/admin/reviews/review-one?section=history");
  expect(within(row).getByRole("link", { name: "Open order" })).toHaveAttribute(
    "href",
    "/admin/orders/order-reference",
  );
  expect(screen.getByRole("link", { name: /Next/ })).toHaveAttribute(
    "href",
    expect.stringContaining("after=next-cursor"),
  );
  // Moderation stays on the record, behind its policy check.
  expect(
    screen.queryByRole("button", { name: /Publish|Hide|Reject/ }),
  ).toBeNull();
});

it.each([false, true])(
  "keeps its review header and filtered return through a failed read and retry (admin=%s)",
  async (admin) => {
    const id = "730280b5-4e7a-4000-8000-000000000001";
    const review = {
      id,
      order_id: "order-one",
      version: 1,
      game: "Fixture game",
      slug: "fixture",
      state: "pending",
      rating: 4,
      created_at: "2026-09-28T00:00:00Z",
      updated_at: "2026-09-28T00:00:00Z",
    };
    let loading = true;
    let error: Error | null = null;
    const reload = vi.fn();
    vi.mocked(useResource).mockImplementation((path) => ({
      data:
        loading || error
          ? null
          : path.includes("history")
            ? { revisions: [] }
            : {
                review,
                body: "Customer feedback",
                answers: {},
                policy: {
                  release_id: "release",
                  policy: { content: "Policy", fields: [], rules: [] },
                  references: [],
                },
                response: "",
              },
      loading,
      error,
      reload,
    }));
    const base = admin ? "/admin/reviews" : "/reviews";
    const listState = { reviewSearch: "state=pending" };
    const router = createMemoryRouter(
      [
        {
          path: base + "/:id",
          element: (
            <PageTitleProvider>
              <PageDocumentTitle fallback="Moderate purchase review" />
              <ReviewDetail admin={admin} />
            </PageTitleProvider>
          ),
        },
      ],
      { initialEntries: [{ pathname: `${base}/${id}`, state: listState }] },
    );
    render(<RouterProvider router={router} />);
    const heading = await screen.findByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(/^Review 730280b5$/);
    const back = screen.queryByRole("link", { name: /Back to review list/ });
    if (admin) expect(back).toBeNull();
    else expect(back).toHaveAttribute("href", base + "?state=pending");
    expect(screen.getByRole("status")).toHaveTextContent("Loading review…");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    loading = false;
    error = new Error("Service unavailable");
    await act(async () => {
      await router.navigate(`${base}/${id}?section=overview`, {
        state: listState,
      });
    });
    expect(screen.getByRole("heading", { level: 1 })).toBe(heading);
    expect(screen.queryByRole("link", { name: /Back to review list/ })).toBe(
      back,
    );
    expect(document.querySelector(".record-status .mono")).toBeNull();
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    expect(reload).toHaveBeenCalledOnce();
    expect(heading).toHaveFocus();
    error = null;
    await act(async () => {
      await router.navigate(`${base}/${id}`, { state: listState });
    });
    expect(screen.getByRole("heading", { level: 1 })).toBe(heading);
    expect(screen.queryByRole("link", { name: /Back to review list/ })).toBe(
      back,
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.querySelector(".record-status .mono")).toHaveTextContent(
      id,
    );
    expect(document.title).toBe("Review 730280b5 — PLAYORA");
  },
);

it.each([
  [false, "/orders/order-one/progress#purchase-review"],
  [true, "/admin/orders/order-one?section=fulfillment#purchase-review"],
])(
  "links the review to its order's own review panel address (admin=%s, round 37)",
  async (admin, href) => {
    const id = "730280b5-4e7a-4000-8000-000000000001";
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path.includes("history")
        ? { revisions: [] }
        : {
            review: {
              id,
              order_id: "order-one",
              version: 1,
              game: "Fixture game",
              slug: "fixture",
              state: "published",
              rating: 4,
              created_at: "2026-09-28T00:00:00Z",
              updated_at: "2026-09-28T00:00:00Z",
            },
            body: "Customer feedback",
            answers: {},
            policy: {
              release_id: "release",
              policy: { content: "Policy", fields: [], rules: [] },
              references: [],
            },
            response: "",
          },
      loading: false,
      error: null,
      reload: vi.fn(),
    }));
    const base = admin ? "/admin/reviews" : "/reviews";
    const router = createMemoryRouter(
      [
        {
          path: base + "/:id",
          element: (
            <PageTitleProvider>
              <ReviewDetail admin={admin} />
            </PageTitleProvider>
          ),
        },
      ],
      { initialEntries: [`${base}/${id}`] },
    );
    render(<RouterProvider router={router} />);
    const link = await screen.findByRole("link", {
      name: admin
        ? "Review original purchase"
        : "Edit or withdraw from your purchase",
    });
    expect(link).toHaveAttribute("href", href);
  },
);
