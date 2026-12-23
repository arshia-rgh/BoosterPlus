import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import PublicReviews from "./public";
import type { Feed } from "./model";

afterEach(() => {
  vi.useRealTimers();
});

function feed(overrides: Partial<Feed> = {}) {
  return {
    game: {
      slug: "fixture-game",
      paused: false,
      configuration: { name: "Fixture Game", review_policy: null },
    },
    items: [
      {
        id: "r1",
        rating: 5,
        body: "Fast and friendly.",
        feedback: [],
        response: "Thank you for the kind words.",
        policy_content: "Synthetic publication policy.",
        purchase_status: "verified_purchase",
        purchase_kind: "shop",
        purchase_name: "Diamonds",
        published_at: "2026-11-01T10:00:00Z",
        updated_at: "2026-11-01T10:00:00Z",
      },
    ],
    next: "",
    count: 4,
    rating_sum: 18,
    histogram: [
      { rating: 5, count: 3 },
      { rating: 3, count: 1 },
    ],
    ...overrides,
  } as unknown as Feed;
}
async function show(data: Feed, search = "") {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/reviews",
        loader: () => data,
        element: <PublicReviews />,
      },
    ],
    { initialEntries: ["/games/fixture-game/reviews" + search] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByLabelText("Customer reviews");
  return router;
}

it("summarises the average, count and a five-row bar list with text values (GameReviews board)", async () => {
  await show(feed());
  const summary = screen
    .getByRole("heading", { name: "Rating summary" })
    .closest("aside") as HTMLElement;
  expect(summary).toHaveTextContent("4.5 out of 5 · 4 reviews");
  const rows = within(
    screen.getByRole("list", { name: "Reviews by rating" }),
  ).getAllByRole("listitem");
  expect(rows.map((row) => row.textContent)).toEqual([
    "5 stars3",
    "4 stars0",
    "3 stars1",
    "2 stars0",
    "1 star0",
  ]);
});

it("shows each review as written, with its stars in words, the purchase and the open response", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  await show(feed());
  const card = screen.getByRole("article");
  expect(card).toHaveTextContent("5 out of 5");
  expect(card).toHaveTextContent("Verified buyer·Diamonds top-up");
  expect(within(card).getByText("1 Nov").tagName).toBe("TIME");
  // Mixed scripts keep their own direction on an Arabic page.
  expect(within(card).getByText("Fast and friendly.")).toHaveAttribute(
    "dir",
    "auto",
  );
  expect(within(card).getByText("Thank you for the kind words.")).toBeVisible();
  expect(within(card).queryByRole("button")).toBeNull();
});

it("shows the buyer's answers and a later refund in words", async () => {
  const [item] = feed().items;
  await show(
    feed({
      items: [
        {
          ...item,
          feedback: [
            { label: "Communication", value: "Clear" },
            { label: "Would you buy again?", value: true },
          ],
          purchase_status: "refund_recorded",
        },
      ] as Feed["items"],
    }),
  );
  const card = screen.getByRole("article");
  expect(
    within(card)
      .getAllByRole("definition")
      .map((answer) => answer.textContent),
  ).toEqual(["Clear", "Yes"]);
  expect(card).toHaveTextContent(
    "A refund was recorded for this purchase. The review stays visible.",
  );
});

it("names an account sale only as an account purchase", async () => {
  const [item] = feed().items;
  await show(
    feed({
      items: [
        { ...item, purchase_kind: "account", purchase_name: "" },
      ] as Feed["items"],
    }),
  );
  expect(screen.getByRole("article")).toHaveTextContent(
    "Verified buyer·Account purchase",
  );
});

it("filters by rating from the first page and keeps the other filters", async () => {
  const router = await show(feed(), "?service=boost&after=cursor");
  fireEvent.click(screen.getByRole("button", { name: "1–2 stars" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?service=boost&rating=1-2");
    // The address changes a moment before the page is drawn again.
    expect(screen.getByRole("button", { name: "1–2 stars" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "All" }));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?service=boost");
  });
});

it("offers all reviews when no review has the chosen rating", async () => {
  await show(feed({ items: [] }), "?rating=4");
  expect(screen.getByText("No reviews with this rating")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Show all reviews" }),
  ).toHaveAttribute("href", "/games/fixture-game/reviews");
});

it("says when an old page link is past the last review", async () => {
  await show(feed({ items: [], count: 4 }), "?after=old");
  expect(screen.getByText("No more reviews")).toBeVisible();
  expect(screen.queryByText("No reviews with this rating")).toBeNull();
});

it("hides the page button that leads nowhere", async () => {
  await show(feed({ next: "older" }), "?rating=5");
  expect(screen.getByRole("link", { name: "Older reviews" })).toHaveAttribute(
    "href",
    "/games/fixture-game/reviews?rating=5&after=older",
  );
  expect(screen.queryByRole("link", { name: "Newest reviews" })).toBeNull();
});

it("says No reviews yet when nothing is published", async () => {
  await show(feed({ items: [], count: 0, rating_sum: 0, histogram: [] }));
  expect(screen.getByText("No reviews yet")).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "Rating summary" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "All" })).toBeNull();
  expect(
    screen.getByRole("heading", {
      name: "How reviews are published",
      level: 2,
    }),
  ).toBeVisible();
});
