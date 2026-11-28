import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { NewsIndex } from "./public";
import { emptyDefinition } from "./model";

afterEach(() => {
  vi.useRealTimers();
});

function article(n: number) {
  return {
    id: `a${String(n)}`,
    game_slug: "fixture-game",
    revision_id: `r${String(n)}`,
    definition: {
      ...emptyDefinition,
      title: `Fixture article ${String(n)}`,
      slug: `fixture-article-${String(n)}`,
      kind: "guide" as const,
      asset: "/catalog-assets/test.webp",
      asset_alt: "",
    },
    published_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
    redirect: false,
  };
}
const pages = new Map([
  ["", { items: [1, 2, 3, 4].map(article), next: "cursor-2" }],
  ["cursor-2", { items: [4, 5, 6].map(article), next: "" }],
]);
function show(path = "/games/fixture-game/news") {
  const loads: string[] = [];
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/news",
        loader: ({ request }) => {
          const after = new URL(request.url).searchParams.get("after") ?? "";
          loads.push(after);
          return {
            page: pages.get(after) ?? { items: [], next: "" },
            slug: "fixture-game",
            origin: "",
          };
        },
        element: <NewsIndex />,
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return { router, loads };
}

it("renders one overlay NewsCard per article, with the first as the lead card (04 §8.1)", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  show();
  const cards = await screen.findAllByRole("article");
  expect(cards).toHaveLength(4);
  expect(cards[0]).toHaveAttribute("data-lead", "true");
  expect(cards[1]).not.toHaveAttribute("data-lead");
  for (const card of cards) {
    // One link per card: the title, which covers the card (DESIGN §6.7).
    const links = within(card).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]?.closest("h3")).not.toBeNull();
    expect(card).toHaveTextContent("1 Nov");
  }
  expect(
    within(cards[0] as HTMLElement).getByRole("link", {
      name: "Fixture article 1",
    }),
  ).toHaveAttribute("href", "/games/fixture-game/news/fixture-article-1");
  expect(screen.getByRole("status")).toHaveTextContent("Showing 4 articles");
});

it("appends the next page in place with Load more and focuses the first new article (DESIGN §6.5)", async () => {
  const { router, loads } = show();
  const more = await screen.findByRole("link", { name: "Load more" });
  expect(more).toHaveAttribute(
    "href",
    "/games/fixture-game/news?after=cursor-2",
  );
  fireEvent.click(more);
  await waitFor(() => {
    expect(screen.getAllByRole("article")).toHaveLength(6);
  });
  // The duplicate article 4 appears once; the URL and earlier cards stay.
  expect(screen.getAllByText("Fixture article 4")).toHaveLength(1);
  expect(router.state.location.search).toBe("");
  expect(loads).toEqual(["", "cursor-2"]);
  await waitFor(() => {
    expect(
      screen.getByRole("link", { name: "Fixture article 5" }),
    ).toHaveFocus();
  });
  expect(
    screen.queryByRole("link", { name: "Load more" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Showing 6 articles");
});

it("keeps a no-script next page reachable and offers the newest articles from it", async () => {
  show("/games/fixture-game/news?after=cursor-2");
  const cards = await screen.findAllByRole("article");
  expect(cards[0]).not.toHaveAttribute("data-lead");
  expect(
    screen.getByRole("link", { name: "Back to the newest articles" }),
  ).toHaveAttribute("href", "/games/fixture-game/news");
});
