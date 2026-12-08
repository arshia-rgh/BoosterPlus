import type { Resource } from "i18next";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import {
  act,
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
    published_at: "2002-11-01T10:00:00Z",
    updated_at: "2002-11-01T10:00:00Z",
    redirect: false,
  };
}
const pages = new Map([
  ["", { items: [1, 2, 3, 4].map(article), next: "cursor-2" }],
  ["cursor-2", { items: [4, 5, 6].map(article), next: "" }],
]);
function show(path = "/games/fixture-game/news", resources?: Resource) {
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
  const view = render(
    resources ? (
      <I18nProvider locale="en" resources={resources}>
        <RouterProvider router={router} />
      </I18nProvider>
    ) : (
      <RouterProvider router={router} />
    ),
  );
  return { router, loads, view };
}

it("renders one overlay NewsCard per article; four share two rows with no lead (#115)", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  show();
  const cards = await screen.findAllByRole("article");
  expect(cards).toHaveLength(4);
  for (const card of cards) {
    expect(card).not.toHaveAttribute("data-lead");
    expect(card).toHaveAttribute("data-span", "6");
  }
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

it("makes the newest article with a cover the lead on the unfiltered first page (#115)", async () => {
  const saved = new Map(pages);
  try {
    const { router } = show();
    await screen.findAllByRole("article");
    pages.set("lead", { items: [1, 2, 3, 4, 5].map(article), next: "" });
    await act(() => router.navigate("/games/fixture-game/news?after=lead"));
    // A later page has no lead, and its short last row shares the width.
    let cards = screen.getAllByRole("article");
    expect(cards[0]).not.toHaveAttribute("data-lead");
    expect(cards[3]).toHaveAttribute("data-span", "6");
    pages.set("", { items: [1, 2, 3, 4, 5].map(article), next: "" });
    await act(() => router.navigate("/games/fixture-game/news"));
    cards = screen.getAllByRole("article");
    expect(cards[0]).toHaveAttribute("data-lead", "true");
    expect(cards[0]?.querySelector("img")).toHaveAttribute(
      "fetchpriority",
      "high",
    );
    expect(cards[1]).not.toHaveAttribute("data-span");
    expect(cards[4]).toHaveAttribute("data-span", "6");
  } finally {
    pages.clear();
    for (const [key, value] of saved) pages.set(key, value);
  }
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

it("retains appended articles while changing interface language", async () => {
  const resources = await loadResources("ar", ["news", "ui"]);
  const { router, view } = show("/games/fixture-game/news?lang=en", resources);
  fireEvent.click(await screen.findByRole("link", { name: "Load more" }));
  await waitFor(() => {
    expect(screen.getAllByRole("article")).toHaveLength(6);
  });
  const first = screen.getByRole("link", { name: "Fixture article 1" });
  await act(async () => {
    await router.navigate("?lang=ar");
  });
  view.rerender(
    <I18nProvider locale="ar" resources={resources}>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  expect(screen.getAllByRole("article")).toHaveLength(6);
  expect(screen.getByRole("link", { name: "Fixture article 1" })).toBe(first);
  expect(
    screen.getByRole("link", { name: "Fixture article 6" }),
  ).toBeInTheDocument();
  expect(router.state.location.search).toBe("?lang=ar");
});
