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
import { useReducer } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { AdminReviewList, AdminReviewRecord } from "./admin";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(post).mockReset();
});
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
      { path: "/admin/reviews", element: <AdminReviewList /> },
      {
        path: "/admin/reviews/:id",
        element: (
          <PageTitleProvider>
            <PageHeader title="Moderate purchase review" afterSlot />
            <AdminReviewRecord />
          </PageTitleProvider>
        ),
      },
    ],
    {
      initialEntries: [
        "/admin/reviews?state=pending&after=cursor&offset=50&pages=0.",
      ],
    },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("link", { name: "Fixture game · 4/5" }));
  await screen.findByLabelText("Internal moderation explanation");
  fireEvent.change(screen.getByLabelText("Internal moderation explanation"), {
    target: { value: "Private pending explanation" },
  });
  fireEvent.click(screen.getByRole("link", { name: "History" }));
  await screen.findByRole("heading", { name: "Review revision history" });
  expect(
    screen.getByRole("region", { name: "Review review-one".slice(0, 15) }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Overview & moderation" }));
  expect(
    await screen.findByLabelText("Internal moderation explanation"),
  ).toHaveValue("Private pending explanation");
  // Back returns to the filtered page the record was opened from.
  expect(
    screen.getByRole("link", { name: "Back to review list" }),
  ).toHaveAttribute(
    "href",
    "/admin/reviews?state=pending&after=cursor&offset=50&pages=0.",
  );
  void router.navigate(
    "/admin/reviews?state=pending&after=cursor&offset=50&pages=0.",
  );
  await screen.findByText("Leave without saving these changes?");
  // The dialog's button can become accessible a moment after its text when
  // the whole suite runs in parallel.
  fireEvent.click(
    await screen.findByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() => {
    expect(router.state.location.search).toBe(
      "?state=pending&after=cursor&offset=50&pages=0.",
    );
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
    [{ path: "/admin/reviews/:id", element: <AdminReviewRecord /> }],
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
  expect(screen.getByRole("region", { name: /^Review / })).toHaveFocus();
});
it("drops the refusal once the refresh it asks for has been done", async () => {
  const row = {
    review: {
      id: "review-one",
      order_id: "order-one",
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
  vi.mocked(useResource).mockImplementation(() => {
    const [version, next] = useReducer((count: number) => count + 1, 1);
    return {
      data: { ...row, review: { ...row.review, version } },
      error: null,
      loading: false,
      reload: next,
    };
  });
  vi.mocked(post).mockRejectedValue(
    Object.assign(new APIError("This review changed."), {
      code: "review_conflict",
      status: 409,
    }),
  );
  render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "/admin/reviews/:id",
            element: (
              <PageTitleProvider>
                <PageHeader title="Moderate purchase review" afterSlot />
                <AdminReviewRecord />
              </PageTitleProvider>
            ),
          },
        ],
        { initialEntries: ["/admin/reviews/review-one"] },
      )}
    />,
  );
  fireEvent.change(
    await screen.findByLabelText("Internal moderation explanation"),
    { target: { value: "Follows the policy" } },
  );
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Publish customer review" }),
  );
  expect(await screen.findByText(/Refresh before continuing/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Refresh review" }));
  expect(
    await screen.findByText(/This review has a newer revision/),
  ).toBeVisible();
  expect(screen.queryByText(/Refresh before continuing/)).toBeNull();
  expect(screen.getByLabelText("Internal moderation explanation")).toHaveValue(
    "Follows the policy",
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
    [{ path: "/admin/reviews", element: <AdminReviewList /> }],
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
  const [first, second] = screen.getAllByRole("row").slice(1) as [
    HTMLElement,
    HTMLElement,
  ];
  expect(
    within(first).getByRole("link", { name: "Fixture game · 2/5" }),
  ).toHaveAttribute("href", "/admin/reviews/review-one");
  expect(within(first).getByRole("link", { name: "order-re" })).toHaveAttribute(
    "href",
    "/admin/orders/order-reference",
  );
  expect(
    within(first).getByRole("link", {
      name: "Moderate review of Fixture game, 2 of 5",
    }),
  ).toHaveAttribute("href", "/admin/reviews/review-one");
  expect(first).toHaveTextContent("Pending moderation");
  expect(second).toHaveTextContent("Hidden");
  expect(screen.getByRole("link", { name: /More reviews/ })).toHaveAttribute(
    "href",
    expect.stringContaining("after=next-cursor"),
  );
  // Moderation stays on the record, behind its policy check.
  expect(
    screen.queryByRole("button", { name: /Publish|Hide|Reject/ }),
  ).toBeNull();
});

function record(state: string, extra: object = {}) {
  return {
    review: {
      id: "review-one",
      order_id: "order",
      version: 1,
      game: "Fixture",
      slug: "fixture",
      state,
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
    ...extra,
  };
}
async function open(value: ReturnType<typeof record>) {
  vi.mocked(useResource).mockImplementation(() => ({
    data: value,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  render(
    <RouterProvider
      router={createMemoryRouter(
        [{ path: "/admin/reviews/:id", element: <AdminReviewRecord /> }],
        { initialEntries: ["/admin/reviews/review-one"] },
      )}
    />,
  );
  await screen.findByText("Feedback");
}

it.each([
  ["pending", ["Publish customer review", "Reject customer review"]],
  ["published", ["Hide customer review", "Publish staff response"]],
  ["hidden", ["Publish customer review", "Reject customer review"]],
  ["rejected", ["Publish customer review"]],
  ["withdrawn", []],
])(
  "offers only the decisions the server takes for a %s review",
  async (state, names) => {
    await open(record(state));
    expect(
      [
        "Publish customer review",
        "Hide customer review",
        "Reject customer review",
        "Publish staff response",
      ].filter((name) => screen.queryByRole("button", { name })),
    ).toEqual(names);
  },
);

it("shows the last decision, its private note and the customer's name", async () => {
  await open(
    record("hidden", {
      reason_code: "privacy",
      internal_reason: "Phone number in the text.",
      customer_name: "Fixture customer",
    }),
  );
  expect(
    screen.getByText(/Last decision: Hidden · Personal data or credentials/),
  ).toBeVisible();
  expect(
    screen.getByText("Internal note: \u2068Phone number in the text.\u2069"),
  ).toBeVisible();
  expect(screen.getByText("Fixture customer")).toBeVisible();
});

it("dates a publish decision by its publication, not by a later response", async () => {
  await open(
    record("published", {
      internal_reason: "Follows the policy.",
      published_at: "2026-11-02T10:00:00Z",
    }),
  );
  expect(screen.getByText(/Last decision: Published/)).toHaveTextContent(
    /2 Nov/,
  );
  expect(
    screen.getByText("Internal note: \u2068Follows the policy.\u2069"),
  ).toBeVisible();
});

it("publishes a response with the policy tick and says so", async () => {
  const value = record("published");
  vi.mocked(post).mockResolvedValue({
    ...value,
    review: { ...value.review, version: 2 },
    response: "Thank you.",
  });
  await open(value);
  fireEvent.change(screen.getByLabelText("Public PLAYORA response"), {
    target: { value: "Thank you." },
  });
  const send = screen.getByRole("button", { name: "Publish staff response" });
  fireEvent.click(send);
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(send);
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.slice(0, 2)).toEqual([
    "/admin/reviews/review-one/respond",
    expect.objectContaining({
      version: 1,
      policy_checked: true,
      response: "Thank you.",
    }),
  ]);
  await waitFor(() => {
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
  });
});

it("names every missing field on the first refused decision", async () => {
  await open(record("pending"));
  fireEvent.click(
    screen.getByRole("button", { name: "Reject customer review" }),
  );
  const reason = screen.getByLabelText("Content-policy violation");
  await waitFor(() => expect(reason).toHaveFocus());
  expect(reason).toBeInvalid();
  expect(
    screen.getByLabelText("Internal moderation explanation"),
  ).toBeInvalid();
  expect(screen.getByRole("checkbox")).toBeInvalid();
  expect(screen.getByText("Explain your decision.")).toBeVisible();
  // Each field says what is wrong; no second list repeats it.
  expect(screen.queryByRole("alert")).toBeNull();
});

it("asks for no violation on a rejected review, which can only be published", async () => {
  await open(record("rejected"));
  expect(screen.queryByLabelText("Content-policy violation")).toBeNull();
  expect(screen.getByText("Rejected")).toHaveAttribute("data-tone", "problem");
});

it("shows an old response before it is published again, and links the order", async () => {
  await open(record("hidden", { response: "An old public answer." }));
  expect(screen.getByText("An old public answer.")).toBeVisible();
  expect(screen.queryByLabelText("Public PLAYORA response")).toBeNull();
  expect(screen.getByRole("link", { name: "Open order" })).toHaveAttribute(
    "href",
    "/admin/orders/order?section=fulfillment",
  );
});

it("moves focus to the record once Try again has loaded it", async () => {
  let failed = true,
    again = () => {};
  const value = record("pending");
  vi.mocked(useResource).mockImplementation(() => {
    const [, tick] = useReducer((count: number) => count + 1, 0);
    again = tick;
    return {
      data: failed ? null : value,
      loading: false,
      error: failed ? new Error("Connection interrupted") : null,
      reload: tick,
    };
  });
  const router = createMemoryRouter(
    [{ path: "/admin/reviews/:id", element: <AdminReviewRecord /> }],
    { initialEntries: ["/admin/reviews/review-one"] },
  );
  render(<RouterProvider router={router} />);
  screen.getByRole("button", { name: "Try again" }).focus();
  failed = false;
  act(again);
  await waitFor(() => {
    expect(
      screen.getByRole("region", { name: "Review review-o" }),
    ).toHaveFocus();
  });
});
