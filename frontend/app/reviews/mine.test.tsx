import "../../tests/dialog";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  type InitialEntry,
} from "react-router";
import { useReducer } from "react";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { MyReview, MyReviews } from "./mine";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
// The form loads on demand; a busy machine must not time that out.
beforeAll(() => import("./form"));
beforeEach(() => {
  vi.mocked(post).mockReset();
});

const summary = {
  id: "review-one",
  order_id: "order-reference",
  version: 2,
  game: "Fixture game",
  slug: "fixture",
  state: "published",
  rating: 4,
  created_at: "2026-09-28T00:00:00Z",
  updated_at: "2026-09-28T00:00:00Z",
  title: "Rank boost",
};
// A first review names its order in the address.
const purchase = "a7000099-0000-4000-8000-000000000099";
const policy = {
  release_id: "release",
  policy: { content: "Accepted fixture policy", fields: [], rules: [] },
  references: [],
};
const review = {
  review: summary,
  body: "سريع جدا, thank you",
  answers: {},
  policy,
  response: "Thanks for writing.",
};
// One object per answer, as the real hook keeps it between renders.
const editable = {
  order_id: summary.order_id,
  game: "Mobile Legends",
  title: "Rank boost",
  eligible: true,
  policy,
  review,
};
const locked = { ...editable, eligible: false };
const sent = {
  ...review,
  review: { ...summary, version: 3, state: "pending", rating: 5 },
};
const sentOrder = { ...editable, review: sent };
const revision = {
  version: 1,
  action: "submitted",
  state: "pending",
  rating: 3,
  body: "First words",
  answers: {},
  policy,
  response: "",
  actor_role: "customer",
  created_at: "2026-09-27T00:00:00Z",
};
const reload = vi.fn();
let failure: Error | null = null;
let eligible = true;
let rows: object[] = [];
let next = "";
beforeEach(() => {
  failure = null;
  eligible = true;
  rows = [summary];
  next = "";
  reload.mockReset();
  vi.mocked(useResource).mockImplementation((path) => ({
    data: failure
      ? null
      : path.startsWith("/reviews?")
        ? { items: rows, next }
        : path.includes("/history")
          ? { revisions: [revision] }
          : path.startsWith("/orders/")
            ? eligible
              ? editable
              : locked
            : review,
    loading: false,
    error: failure,
    reload,
  }));
});
function show(entry: InitialEntry) {
  const router = createMemoryRouter(
    [
      { path: "/reviews", element: <MyReviews /> },
      { path: "/reviews/:id", element: <MyReview /> },
      { path: "/orders", element: <p>Orders</p> },
    ],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("lists the buyer's reviews and opens one with the way back to its filter", async () => {
  show("/reviews?state=published&after=cursor");
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toBe(
    "/reviews?after=cursor&state=published",
  );
  const row = screen.getAllByRole("row")[1] as HTMLElement;
  expect(row).toHaveTextContent("Rank boost · Fixture game");
  expect(row).toHaveTextContent("4 out of 5");
  expect(within(row).getByRole("link", { name: "order-re" })).toHaveAttribute(
    "href",
    "/orders/order-reference",
  );
  fireEvent.click(
    within(row).getByRole("link", { name: "Open review of Rank boost" }),
  );
  expect(
    await screen.findByRole("link", { name: "Back to review list" }),
  ).toHaveAttribute("href", "/reviews?state=published&after=cursor");
});

it("filters by status from the first page, and clears an empty filter", async () => {
  rows = [];
  const router = show("/reviews?after=cursor");
  fireEvent.change(screen.getByLabelText("Review status"), {
    target: { value: "withdrawn" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?state=withdrawn");
  });
  expect(await screen.findByText("No reviews with this status")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(await screen.findByText("No reviews yet")).toBeVisible();
  // The pressed button is gone, so focus waits on the filter.
  expect(screen.getByLabelText("Review status")).toHaveFocus();
  expect(
    screen.getByRole("link", { name: "View your orders" }),
  ).toHaveAttribute("href", "/orders");
});

it("opens an old link to hidden reviews under the shared filter", () => {
  show("/reviews?state=hidden");
  expect(vi.mocked(useResource).mock.lastCall?.[0]).toBe(
    "/reviews?after=&state=changes_requested",
  );
  expect(screen.getByLabelText("Review status")).toHaveDisplayValue(
    "Changes requested",
  );
});

it("hides the page button that leads nowhere", async () => {
  next = "older";
  const router = show("/reviews");
  expect(screen.queryByRole("button", { name: "Newest reviews" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Older reviews" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?after=older");
  });
});

it("keeps the title and filter when the list can't load, and tries again", () => {
  failure = new Error("offline");
  show("/reviews");
  expect(
    screen.getByRole("heading", { level: 1, name: "Your purchase reviews" }),
  ).toBeVisible();
  expect(screen.getByLabelText("Review status")).toBeVisible();
  expect(screen.getByText("We couldn’t load your reviews.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalled();
});

it("sends an edited review with its version and the policy tick, then says it is checked", async () => {
  show("/reviews/review-one");
  const words = await screen.findByLabelText("Your review");
  // The buyer's words are never changed, and keep their own direction.
  expect(words).toHaveValue("سريع جدا, thank you");
  expect(words).toHaveAttribute("dir", "auto");
  expect(screen.getByRole("radio", { name: "4 stars" })).toBeChecked();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  const send = screen.getByRole("button", {
    name: "Edit and resubmit my review",
  });
  fireEvent.click(send);
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio", { name: "5 stars" }));
  fireEvent.click(screen.getByRole("checkbox"));
  vi.mocked(post).mockResolvedValue(sent);
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/orders/") ? sentOrder : sent,
    loading: false,
    error: null,
    reload,
  }));
  fireEvent.click(send);
  expect(
    await screen.findByText("Sent. We check it before it is published."),
  ).toBeVisible();
  expect(vi.mocked(post).mock.calls[0]?.slice(0, 2)).toEqual([
    "/orders/order-reference/review",
    expect.objectContaining({
      version: 2,
      rating: 5,
      accept_policy: true,
      body: "سريع جدا, thank you",
    }),
  ]);
});

it("withdraws only after the confirm", async () => {
  show("/reviews/review-one");
  const withdraw = await screen.findByRole("button", {
    name: "Withdraw my review",
  });
  expect(withdraw).toHaveAttribute("data-variant", "destructive");
  // The form must not give way to the loading rows when the confirm opens.
  withdraw.focus();
  fireEvent.click(withdraw);
  expect(screen.getByLabelText("Your review")).toBeVisible();
  expect(withdraw).toBeVisible();
  const confirm = await screen.findByRole("alertdialog", {
    name: "Withdraw your review?",
  });
  fireEvent.click(within(confirm).getByRole("button", { name: "Keep review" }));
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(withdraw).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(withdraw);
  vi.mocked(post).mockResolvedValue({
    ...review,
    review: { ...summary, version: 3, state: "withdrawn" },
  });
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Withdraw my review",
    }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/orders/order-reference/review/withdraw",
      { version: 2 },
      expect.anything(),
    );
  });
});

it("keeps an edit through the tabs and asks before leaving with it", async () => {
  const router = show("/reviews/review-one");
  fireEvent.change(await screen.findByLabelText("Your review"), {
    target: { value: "Edited words" },
  });
  fireEvent.click(screen.getByRole("link", { name: "History" }));
  const history = await screen.findByRole("table");
  // The heads, then the revision's facts and its text.
  expect(within(history).getAllByRole("row")).toHaveLength(3);
  fireEvent.click(screen.getByRole("link", { name: "Accepted policy" }));
  expect(
    await screen.findByRole("heading", { name: "Accepted policy" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  expect(await screen.findByLabelText("Your review")).toHaveValue(
    "Edited words",
  );
  await act(async () => {
    void router.navigate("/reviews");
    await Promise.resolve();
  });
  expect(
    await screen.findByText("Leaving discards the changes to your review."),
  ).toBeInTheDocument();
});

it("offers no editor when the purchase no longer qualifies, but shows the text", async () => {
  eligible = false;
  show("/reviews/review-one");
  expect(
    await screen.findByText(/This purchase can’t be reviewed right now/),
  ).toBeVisible();
  expect(screen.queryByLabelText("Your review")).toBeNull();
  expect(screen.getByText(review.body)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Withdraw my review" }),
  ).toBeVisible();
});

it.each([
  ["hidden", true, "Changes requested"],
  ["rejected", true, "Changes requested"],
  ["hidden", false, "Not published"],
])(
  "shows a %s review (editable: %s) as %s, and says what to do",
  async (state, open, label) => {
    const unpublished = {
      ...review,
      review: { ...summary, state, closed: !open },
    };
    serve(
      {
        order: { ...editable, eligible: open, review: unpublished },
        record: unpublished,
      },
      {},
    );
    show("/reviews/review-one");
    expect(await screen.findByText(label)).toBeVisible();
    expect(screen.queryByText(/after moderation/)).toBeNull();
    const advice = screen.queryByText(/Edit it to follow the review policy/);
    if (open) expect(advice).toBeVisible();
    else expect(advice).toBeNull();
  },
);

it("shows a stored choice by its label, and no response once the review isn't public", async () => {
  const written = {
    ...sent,
    answers: { speed: "as_expected" },
    policy: {
      ...policy,
      policy: {
        ...policy.policy,
        fields: [
          {
            key: "speed",
            label: "How was the speed?",
            help: "",
            type: "select",
            stage: "order",
            required: false,
            reference: "",
            options: [{ key: "as_expected", label: "As expected", units: 0 }],
            min: "",
            max: "",
            step: "",
            unit: "",
            min_length: 0,
            max_length: 0,
            min_selections: 0,
            max_selections: 0,
          },
        ],
      },
    },
  };
  serve({ order: { ...locked, review: written }, record: written }, {});
  show("/reviews/review-one");
  expect(await screen.findByText("As expected")).toBeVisible();
  expect(screen.queryByText("as_expected")).toBeNull();
  expect(screen.queryByText("Thanks for writing.")).toBeNull();
});

it("keeps each revision's text in the history", async () => {
  show("/reviews/review-one?section=history");
  fireEvent.click(await screen.findByRole("button", { name: /^Show text/ }));
  expect(screen.getByText("First words")).toBeVisible();
});

it("writes a first review and opens it once it is sent, whatever the next read says", async () => {
  const written = {
    ...review,
    review: { ...summary, version: 1, state: "pending" },
  };
  serve({ order: { ...editable, review: null } }, {});
  vi.mocked(post).mockImplementation(() => {
    serve({ order: { ...editable, review: written }, record: written }, {});
    return Promise.resolve({ review: { id: "review-one" } });
  });
  const router = show(`/reviews/new?order=${purchase}`);
  expect(
    await screen.findByRole("heading", { name: "Review this purchase" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Back to order" })).toHaveAttribute(
    "href",
    `/orders/${purchase}`,
  );
  fireEvent.click(await screen.findByRole("radio", { name: "5 stars" }));
  expect(screen.queryByRole("button", { name: /Withdraw/ })).toBeNull();
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "First words" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  // No leave prompt: the review is saved.
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/reviews/review-one");
  });
  expect(router.state.location.state).toEqual({
    reviewOrder: purchase,
    reviewSent: true,
  });
  expect(post).toHaveBeenCalledWith(
    "/orders/order-reference/review",
    expect.objectContaining({ version: 0, rating: 5, body: "First words" }),
    expect.anything(),
  );
  expect(
    await screen.findByText("Sent. We check it before it is published."),
  ).toBeVisible();
});

it("keeps a first review's text when another tab sent one first", async () => {
  vi.mocked(post).mockRejectedValueOnce(conflict());
  const other = {
    ...review,
    body: "From the other tab",
    review: { ...summary, version: 1, state: "pending" },
  };
  serve(
    { order: { ...editable, review: null } },
    { order: { ...editable, review: other }, record: other },
  );
  const router = show(`/reviews/new?order=${purchase}`);
  fireEvent.click(await screen.findByRole("radio", { name: "5 stars" }));
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "Typed here" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Refresh review" }),
  );
  expect(await screen.findByText("From the other tab")).toBeVisible();
  expect(screen.getByLabelText("Your review")).toHaveValue("Typed here");
  expect(router.state.location.pathname).toBe("/reviews/new");
  // It goes out as an edit of the review that is there now.
  vi.mocked(post).mockResolvedValue({ review: { id: "review-one" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Edit and resubmit my review" }),
  );
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/reviews/review-one");
  });
  expect(post).toHaveBeenLastCalledWith(
    "/orders/order-reference/review",
    expect.objectContaining({ version: 1, body: "Typed here" }),
    expect.anything(),
  );
});

it("asks for no review where none can be sent, and needs an order", async () => {
  serve({ order: { ...locked, review: null } }, {});
  show(`/reviews/new?order=${purchase}`);
  expect(
    await screen.findByText(
      "You can’t send a review for this purchase right now.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("radiogroup")).toBeNull();
  cleanup();
  vi.mocked(useResource).mockClear();
  for (const address of ["/reviews/new", "/reviews/new?order=../private"]) {
    cleanup();
    show(address);
    expect(
      await screen.findByRole("link", { name: "View your orders" }),
    ).toHaveAttribute("href", "/orders");
    expect(useResource).not.toHaveBeenCalled();
  }
});

it.each([
  [true, /It isn’t public\. You can edit it and send it again\.$/],
  [false, /It isn’t public\.$/],
])(
  "says a review was withdrawn (editable: %s) and moves focus there",
  async (open, words) => {
    const gone = {
      ...review,
      review: { ...summary, version: 3, state: "withdrawn" },
    };
    vi.mocked(post).mockResolvedValue(gone);
    serve(
      { order: { ...editable, eligible: open } },
      { order: { ...editable, eligible: open, review: gone }, record: gone },
    );
    show("/reviews/review-one");
    fireEvent.click(
      await screen.findByRole("button", { name: "Withdraw my review" }),
    );
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Withdraw my review",
      }),
    );
    const said = await screen.findByText(/^You withdrew this review on/);
    expect(said).toHaveTextContent(words);
    await waitFor(() => {
      expect(said.closest(".review-withdrawn")).toHaveFocus();
    });
    expect(screen.queryByRole("button", { name: /Withdraw/ })).toBeNull();
  },
);

it("asks again when the review changes twice", async () => {
  vi.mocked(post).mockRejectedValue(conflict());
  serve(
    {},
    { order: { ...editable, review: { ...sent, body: "Second words" } } },
  );
  show("/reviews/review-one");
  fireEvent.change(await screen.findByLabelText("Your review"), {
    target: { value: "Typed here" },
  });
  for (let round = 1; round <= 2; round++) {
    const send = screen.getByRole("button", {
      name: "Edit and resubmit my review",
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(send);
    const refresh = await screen.findByRole("button", {
      name: "Refresh review",
    });
    expect(send).toBeDisabled();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    if (round === 1) {
      fireEvent.click(refresh);
      await waitFor(() => {
        expect(send).toBeEnabled();
      });
    }
  }
  expect(screen.getByLabelText("Your review")).toHaveValue("Typed here");
});

const conflict = () =>
  Object.assign(new APIError("changed"), {
    code: "review_conflict",
    status: 409,
  });
type Served = { order?: object; record?: object; error?: Error };
/** Reads answer `before` until one is reloaded, then `after`, as a server would. */
function serve(before: Served, after: Served) {
  let served = before;
  const views = new Set<() => void>();
  vi.mocked(useResource).mockImplementation((path) => {
    const [, tick] = useReducer((count: number) => count + 1, 0);
    views.add(tick);
    return {
      data: served.error
        ? null
        : path.startsWith("/orders/")
          ? (served.order ?? editable)
          : (served.record ?? review),
      loading: false,
      error: served.error ?? null,
      reload: () => {
        reload(path);
        served = after;
        views.forEach((view) => {
          view();
        });
      },
    };
  });
}

it("reads the whole record again after a conflict and keeps the typed text", async () => {
  vi.mocked(post).mockRejectedValue(conflict());
  const answered = { ...review, response: "A newer answer." };
  serve({}, { order: sentOrder, record: answered });
  show("/reviews/review-one");
  fireEvent.change(await screen.findByLabelText("Your review"), {
    target: { value: "Typed here" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Edit and resubmit my review" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Refresh review" }),
  );
  expect(reload.mock.calls.flat().sort()).toEqual([
    "/orders/order-reference/review",
    "/reviews/review-one",
  ]);
  expect(await screen.findByText("A newer answer.")).toBeVisible();
  // The saved review stands above what was typed, until they are the same.
  const saved = screen.getByText("Your saved review is different");
  expect(saved.closest(".ui-note")).toHaveTextContent(
    /Sending replaces it with what you typed below\..*Saved .*5 out of 5سريع جدا/,
  );
  expect(screen.getByLabelText("Your review")).toHaveValue("Typed here");
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});

it("shows the newer review when nothing was typed before the conflict", async () => {
  vi.mocked(post).mockRejectedValue(conflict());
  serve(
    {},
    { order: { ...editable, review: { ...sent, body: "Newer words" } } },
  );
  show("/reviews/review-one");
  fireEvent.click(
    await screen.findByRole("button", { name: "Withdraw my review" }),
  );
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Withdraw my review",
    }),
  );
  const dialog = within(screen.getByRole("alertdialog"));
  const refresh = await dialog.findByRole("button", { name: "Refresh review" });
  // Neither may go ahead before the refresh.
  expect(
    dialog.getByRole("button", { name: "Withdraw my review" }),
  ).toBeDisabled();
  refresh.focus();
  fireEvent.click(refresh);
  await waitFor(() => {
    expect(screen.getByLabelText("Your review")).toHaveValue("Newer words");
  });
  // The confirm stays open over the fresh form; its button left with the old.
  expect(
    dialog.getByRole("heading", { name: "Withdraw your review?" }),
  ).toHaveFocus();
  fireEvent.click(dialog.getByRole("button", { name: "Keep review" }));
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
  expect(
    screen.getByRole("heading", { name: "Edit purchase feedback" }),
  ).toHaveFocus();
});

it("says in the confirm that its refresh failed, again after every try", async () => {
  vi.mocked(post).mockRejectedValue(conflict());
  // The mocked reads answer with this object, so the test changes it between tries.
  const next: Served = { error: new Error("offline") };
  serve({}, next);
  show("/reviews/review-one");
  fireEvent.click(
    await screen.findByRole("button", { name: "Withdraw my review" }),
  );
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Withdraw my review" }));
  const button = await dialog.findByRole("button", { name: "Refresh review" });
  const failure =
    "This review changed, and we couldn’t refresh it. Refresh it before you continue.";
  button.focus();
  fireEvent.click(button);
  await waitFor(() => {
    expect(button).toHaveTextContent("Try again");
  });
  const notice = dialog.getByRole("alert");
  expect(notice).toHaveTextContent(failure);
  expect(notice).toHaveAttribute("data-tone", "danger");
  expect(
    dialog.getByRole("button", { name: "Withdraw my review" }),
  ).toBeDisabled();
  // The notice was read out itself; the same words later need the status.
  const status = within(
    notice.closest<HTMLElement>(".review-changed") ?? notice,
  ).getByRole("status");
  expect(status).toBeEmptyDOMElement();
  for (let tries = 0; tries < 2; tries++) {
    fireEvent.click(button);
    expect(status).toBeEmptyDOMElement();
    await waitFor(() => {
      expect(status).toHaveTextContent(failure);
    });
    expect(button).toHaveFocus();
  }
  delete next.error;
  next.order = { ...editable, review: { ...sent, body: "Newer words" } };
  fireEvent.click(button);
  await waitFor(() => {
    expect(dialog.queryByRole("alert")).toBeNull();
  });
  expect(
    dialog.getByRole("button", { name: "Withdraw my review" }),
  ).toBeEnabled();
  expect(
    dialog.getByRole("heading", { name: "Withdraw your review?" }),
  ).toHaveFocus();
});

it("closes the confirm for good when another tab withdrew the review first", async () => {
  const gone = {
    ...review,
    review: { ...summary, version: 3, state: "withdrawn" },
  };
  vi.mocked(post).mockRejectedValueOnce(conflict());
  serve({}, { order: { ...editable, review: gone }, record: gone });
  show("/reviews/review-one");
  fireEvent.click(
    await screen.findByRole("button", { name: "Withdraw my review" }),
  );
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Withdraw my review",
    }),
  );
  fireEvent.click(
    await within(screen.getByRole("alertdialog")).findByRole("button", {
      name: "Refresh review",
    }),
  );
  await screen.findByText(/^You withdrew this review on/);
  expect(screen.queryByRole("alertdialog")).toBeNull();
  // Sent again, the review can be withdrawn again, but nobody asked to.
  vi.mocked(post).mockResolvedValue({
    ...sent,
    review: { ...sent.review, version: 4 },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Edit and resubmit my review" }),
  );
  await screen.findByRole("button", { name: "Withdraw my review" });
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("keeps the typed text readable when the purchase stops qualifying", async () => {
  vi.mocked(post).mockRejectedValue(conflict());
  serve({}, { order: locked });
  show("/reviews/review-one");
  fireEvent.change(await screen.findByLabelText("Your review"), {
    target: { value: "Typed here" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Edit and resubmit my review" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Refresh review" }),
  );
  expect(await screen.findByText("Typed here")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Edit and resubmit my review" }),
  ).toBeNull();
  expect(
    screen.getByRole("button", { name: "Withdraw my review" }),
  ).toBeVisible();
});

it("moves focus to the title once Try again has loaded the review", async () => {
  serve({ error: new Error("Connection interrupted") }, {});
  const router = createMemoryRouter(
    [{ path: "/reviews/:id", element: <MyReview /> }],
    { initialEntries: ["/reviews/review-one"] },
  );
  render(<RouterProvider router={router} />);
  const again = screen.getByRole("button", { name: "Try again" });
  again.focus();
  fireEvent.click(again);
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Purchase review history" }),
    ).toHaveFocus();
  });
});

// The read after a save may fail, or be an older one that arrives late.
it.each([
  ["fails", { error: new Error("offline") }],
  ["is still the old one", { order: { ...editable }, record: { ...review } }],
])(
  "keeps a sent edit and a withdrawal when the next read %s",
  async (_, after: Served) => {
    serve({}, after);
    const router = show("/reviews/review-one");
    fireEvent.change(await screen.findByLabelText("Your review"), {
      target: { value: "Edited words" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    vi.mocked(post).mockResolvedValue({ ...sent, body: "Edited words" });
    fireEvent.click(
      screen.getByRole("button", { name: "Edit and resubmit my review" }),
    );
    expect(
      await screen.findByText("Sent. We check it before it is published."),
    ).toBeVisible();
    expect(reload).toHaveBeenCalledTimes(2);
    expect(screen.getByText("In review")).toBeVisible();
    expect(screen.queryByText("Published")).toBeNull();
    expect(screen.getByLabelText("Your review")).toHaveValue("Edited words");
    vi.mocked(post).mockResolvedValue({
      ...sent,
      review: { ...sent.review, version: 4, state: "withdrawn" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Withdraw my review" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Withdraw my review",
      }),
    );
    expect(
      await screen.findByText(/^You withdrew this review on/),
    ).toBeVisible();
    expect(vi.mocked(post).mock.lastCall?.[1]).toEqual({ version: 3 });
    expect(screen.queryByRole("button", { name: /Withdraw/ })).toBeNull();
    // Everything is saved, so leaving asks nothing.
    await act(() => router.navigate("/orders"));
    expect(screen.getByText("Orders")).toBeVisible();
  },
);

it.each([
  [
    "published",
    true,
    "It is removed from the public page. You can edit it and send it again later.",
  ],
  [
    "published",
    false,
    "It is removed from the public page. You can’t send a review for this purchase right now.",
  ],
  [
    "pending",
    true,
    "It stays off the public page. You can edit it and send it again later.",
  ],
  [
    "hidden",
    false,
    "It stays off the public page. You can’t send a review for this purchase right now.",
  ],
])(
  "says what withdrawing a %s review does (editable: %s)",
  async (state, open, words) => {
    const record = { ...review, review: { ...summary, state } };
    const order = { ...editable, eligible: open, review: record };
    serve({ order, record }, {});
    show("/reviews/review-one");
    fireEvent.click(
      await screen.findByRole("button", { name: "Withdraw my review" }),
    );
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(words);
  },
);

it("keeps text typed after a failed refresh when Try again finds a newer review", async () => {
  vi.mocked(post).mockRejectedValue(conflict());
  let answer: Served = {};
  vi.mocked(useResource).mockImplementation((path) => {
    const [, tick] = useReducer((count: number) => count + 1, 0);
    return {
      data: answer.error
        ? null
        : path.startsWith("/orders/")
          ? (answer.order ?? editable)
          : (answer.record ?? review),
      loading: false,
      error: answer.error ?? null,
      reload: tick,
    };
  });
  show("/reviews/review-one");
  fireEvent.click(
    await screen.findByRole("button", { name: "Withdraw my review" }),
  );
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Withdraw my review" }));
  const refresh = await dialog.findByRole("button", { name: "Refresh review" });
  answer = { error: new Error("offline") };
  fireEvent.click(refresh);
  fireEvent.click(dialog.getByRole("button", { name: "Keep review" }));
  fireEvent.change(screen.getByLabelText("Your review"), {
    target: { value: "Typed later" },
  });
  answer = { order: sentOrder, record: sent };
  for (const again of screen.getAllByRole("button", { name: "Try again" }))
    fireEvent.click(again);
  expect(
    await screen.findByText("Your saved review is different"),
  ).toBeVisible();
  expect(screen.getByLabelText("Your review")).toHaveValue("Typed later");
});

it("asks for the tick again when Try again brings a newer policy", async () => {
  const newer = {
    ...editable,
    policy: { ...policy, release_id: "release-next" },
  };
  serve({}, { order: newer });
  show("/reviews/review-one");
  fireEvent.change(await screen.findByLabelText("Your review"), {
    target: { value: "Typed here" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("checkbox")).toBeChecked();
  const terms = () =>
    screen.getByRole("button", { name: "Review publication policy" });
  fireEvent.click(terms());
  expect(terms()).toHaveAttribute("aria-expanded", "false");
  const read = vi.mocked(useResource).mock.results.at(-1)?.value as ReturnType<
    typeof useResource
  >;
  act(() => {
    read.reload();
  });
  expect(screen.getByLabelText("Your review")).toHaveValue("Typed here");
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  // Closed over the old policy, open again for the new one.
  expect(terms()).toHaveAttribute("aria-expanded", "true");
});

it("offers no withdrawal while a send is on its way", async () => {
  let answer: (value: object) => void = () => {};
  vi.mocked(post).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  show("/reviews/review-one");
  fireEvent.click(await screen.findByRole("checkbox"));
  const withdraw = () =>
    screen.getByRole("button", { name: "Withdraw my review" });
  expect(withdraw()).toBeEnabled();
  fireEvent.click(
    screen.getByRole("button", { name: "Edit and resubmit my review" }),
  );
  expect(withdraw()).toBeDisabled();
  await act(async () => {
    answer(sent);
    await Promise.resolve();
  });
  expect(withdraw()).toBeEnabled();
});

it.each([true, false])(
  "keeps an unsent edit when the review is withdrawn (editable: %s)",
  async (open) => {
    const gone = {
      ...review,
      review: { ...summary, version: 3, state: "withdrawn" },
    };
    vi.mocked(post).mockResolvedValue(gone);
    serve(
      {},
      { order: { ...editable, eligible: open, review: gone }, record: gone },
    );
    show("/reviews/review-one");
    fireEvent.change(await screen.findByLabelText("Your review"), {
      target: { value: "Rewritten, not sent" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Withdraw my review" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Withdraw my review",
      }),
    );
    expect(
      await screen.findByText(/^You withdrew this review on/),
    ).toBeVisible();
    expect(
      open
        ? screen.getByDisplayValue("Rewritten, not sent")
        : screen.getByText("Rewritten, not sent"),
    ).toBeVisible();
  },
);

/** Each path answers when the test says so. */
function answering() {
  const answers = new Map<string, unknown>();
  const readers = new Set<() => void>();
  vi.mocked(useResource).mockImplementation((path) => {
    const [, refresh] = useReducer((count: number) => count + 1, 0);
    readers.add(refresh);
    const answer = answers.get(path);
    return {
      data: answer instanceof Error ? null : (answer ?? null),
      loading: answer === undefined,
      error: answer instanceof Error ? answer : null,
      reload,
    };
  });
  return (path: string, value: unknown) => {
    answers.set(path, value);
    act(() => {
      readers.forEach((refresh) => {
        refresh();
      });
    });
  };
}
const asked = (path: string) =>
  vi.mocked(useResource).mock.calls.some(([called]) => called === path);
const own = {
  ...review,
  review: { ...summary, order_id: purchase },
};
const ownOrder = { ...editable, order_id: purchase, review: own };

it("asks for the review and its order together when opened from the list", async () => {
  const answer = answering();
  show("/reviews");
  answer("/reviews?after=&state=", { items: [own.review], next: "" });
  vi.mocked(useResource).mockClear();
  fireEvent.click(
    screen.getByRole("link", { name: "Open review of Rank boost" }),
  );
  await screen.findByRole("heading", { name: "Purchase review history" });
  expect(asked("/reviews/review-one")).toBe(true);
  expect(asked(`/orders/${purchase}/review`)).toBe(true);
  // The order may answer first; the page still waits for the review.
  answer(`/orders/${purchase}/review`, ownOrder);
  expect(screen.queryByLabelText("Your review")).toBeNull();
  expect(screen.getByText("Loading review…")).toBeInTheDocument();
  answer("/reviews/review-one", own);
  expect(await screen.findByLabelText("Your review")).toHaveValue(own.body);
});

it("never shows a linked order that isn't the review's own", async () => {
  const other = "b7000099-0000-4000-8000-000000000099";
  const answer = answering();
  show({ pathname: "/reviews/review-one", state: { reviewOrder: other } });
  answer(`/orders/${other}/review`, {
    ...ownOrder,
    order_id: other,
    review: { ...own, body: "Another purchase" },
  });
  answer("/reviews/review-one", own);
  expect(screen.queryByText("Another purchase")).toBeNull();
  expect(screen.queryByLabelText("Your review")).toBeNull();
  answer(`/orders/${purchase}/review`, ownOrder);
  expect(await screen.findByLabelText("Your review")).toHaveValue(own.body);
  expect(screen.queryByText("Another purchase")).toBeNull();
});

it.each([
  ["no order", undefined],
  ["something else", { reviewOrder: "../wallet" }],
])(
  "finds the order through the review when the address brings %s",
  async (_, state) => {
    const answer = answering();
    show({ pathname: "/reviews/review-one", state });
    expect(
      vi
        .mocked(useResource)
        .mock.calls.some(([path]) => path.startsWith("/orders/")),
    ).toBe(false);
    answer("/reviews/review-one", own);
    answer(`/orders/${purchase}/review`, ownOrder);
    expect(await screen.findByLabelText("Your review")).toHaveValue(own.body);
  },
);

it("shows one error and nothing of the order when the review can't load", () => {
  const answer = answering();
  show({ pathname: "/reviews/review-one", state: { reviewOrder: purchase } });
  answer(`/orders/${purchase}/review`, ownOrder);
  answer("/reviews/review-one", new Error("offline"));
  expect(screen.getAllByText("We couldn’t load this review.")).toHaveLength(1);
  expect(screen.queryByText(own.body)).toBeNull();
  answer("/reviews/review-one", own);
  expect(screen.queryByText("We couldn’t load this review.")).toBeNull();
});
