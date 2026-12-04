import { fireEvent, render, screen, within } from "@testing-library/react";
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
async function show(data: Feed) {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/reviews",
        loader: () => data,
        element: <PublicReviews />,
      },
    ],
    { initialEntries: ["/games/fixture-game/reviews"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByLabelText("Customer reviews");
}

it("summarises the average, count and a five-row bar list with text values (04 §8.3)", async () => {
  await show(feed());
  const summary = screen.getByRole("region", { name: "Rating summary" });
  expect(summary).toHaveTextContent("4.5out of 5");
  expect(summary).toHaveTextContent("4 published reviews");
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
  // No heading per review; the page h1 comes from the game shell.
  expect(screen.queryAllByRole("heading")).toHaveLength(0);
});

it("renders each review as an article with stars in words, Verified buyer, a date and the staff response behind a disclosure", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  await show(feed());
  const card = screen.getByRole("article");
  expect(card).toHaveTextContent("5 out of 5");
  expect(card).toHaveTextContent("Verified buyer");
  expect(within(card).getByText("1 Nov").tagName).toBe("TIME");
  const response = within(card).getByRole("button", {
    name: "PLAYORA response",
  });
  expect(response).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(response);
  expect(within(card).getByText("Thank you for the kind words.")).toBeVisible();
});

it("says No reviews yet when nothing is published", async () => {
  await show(feed({ items: [], count: 0, rating_sum: 0, histogram: [] }));
  expect(screen.getByText("No reviews yet")).toBeVisible();
  expect(
    screen.queryByRole("region", { name: "Rating summary" }),
  ).not.toBeInTheDocument();
});
