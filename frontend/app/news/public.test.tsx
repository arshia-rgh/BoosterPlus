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
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NewsIndex } from "./public";
import { NewsError } from "./error";
import { emptyDefinition } from "./model";
import { get } from "../identity/api";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));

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
const nextPage = (path: string) =>
  Promise.resolve(
    pages.get(new URLSearchParams(path.split("?")[1]).get("after") ?? ""),
  );
beforeEach(() => {
  vi.mocked(get).mockReset().mockImplementation(nextPage);
});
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

it("shows one card per article under the count of what is on screen", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  show();
  const cards = await screen.findAllByRole("article");
  expect(cards).toHaveLength(4);
  for (const card of cards) {
    // One link per card: the title, which covers the card (DESIGN §6.7).
    const links = within(card).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]?.closest("h3")).not.toBeNull();
    expect(card).toHaveTextContent("Guide · 1 Nov");
  }
  expect(
    within(cards[0] as HTMLElement).getByRole("link", {
      name: "Fixture article 1",
    }),
  ).toHaveAttribute("href", "/games/fixture-game/news/fixture-article-1");
  expect(screen.getByRole("status")).toHaveTextContent("Showing 4 articles");
});

it("filters by type at once and by words on Enter, from the newest articles", async () => {
  const { router } = show("/games/fixture-game/news?lang=en&after=cursor-2");
  fireEvent.change(await screen.findByLabelText("Reading type"), {
    target: { value: "update" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?kind=update&lang=en");
  });
  const search = screen.getByLabelText("Search articles");
  fireEvent.change(search, { target: { value: " patch " } });
  fireEvent.submit(search.closest("form") as HTMLFormElement);
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=patch&kind=update&lang=en");
  });
});

it("takes typed words along with the type, and a click elsewhere sends nothing", async () => {
  const { router } = show();
  const search = await screen.findByLabelText("Search articles");
  fireEvent.change(search, { target: { value: "patch" } });
  fireEvent.blur(search);
  // The list stays, so the click that took the focus still lands on its card.
  expect(router.state.navigation.state).toBe("idle");
  expect(screen.getAllByRole("article")).toHaveLength(4);
  fireEvent.change(screen.getByLabelText("Reading type"), {
    target: { value: "update" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=patch&kind=update");
  });
});

/** The filters over a loader that waits for finish() on every filtered address. */
async function slowFilters() {
  let finish = () => {};
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug/news",
        loader: async ({ request }) => {
          if (new URL(request.url).search)
            await new Promise<void>((done) => {
              finish = done;
            });
          return { page: pages.get(""), slug: "fixture-game", origin: "" };
        },
        element: <NewsIndex />,
      },
    ],
    { initialEntries: ["/games/fixture-game/news"] },
  );
  render(<RouterProvider router={router} />);
  const search = await screen.findByLabelText("Search articles");
  return {
    router,
    search,
    type: screen.getByLabelText("Reading type"),
    fill: (value: string) => fireEvent.change(search, { target: { value } }),
    enter: () => fireEvent.submit(search.closest("form") as HTMLFormElement),
    land: async (address: string) => {
      await waitFor(() => {
        expect(router.state.navigation.location?.search).toBe(address);
      });
      finish();
      await waitFor(() => {
        expect(router.state.navigation.state).toBe("idle");
      });
      expect(router.state.location.search).toBe(address);
    },
  };
}

it("keeps a type that is still loading when a search follows it", async () => {
  const { type, fill, enter, land } = await slowFilters();
  fireEvent.change(type, { target: { value: "guide" } });
  expect(type).toHaveValue("guide");
  fill("a");
  enter();
  await land("?q=a&kind=guide");
  expect(type).toHaveValue("guide");
});

it("keeps what is typed while a search or type loads, until the next Enter", async () => {
  const { search, type, fill, enter, land } = await slowFilters();
  fill("pat");
  enter();
  fill("patch");
  await land("?q=pat");
  expect(search).toHaveValue("patch");
  fireEvent.change(type, { target: { value: "patch" } });
  fill("patch notes");
  await land("?q=patch&kind=patch");
  expect(search).toHaveValue("patch notes");
  enter();
  await land("?q=patch+notes&kind=patch");
});

it("clears a search that is still loading, and follows Back", async () => {
  const { router, search, fill, enter, land } = await slowFilters();
  fill("pat");
  enter();
  await waitFor(() => {
    expect(router.state.navigation.location?.search).toBe("?q=pat");
  });
  fill("");
  enter();
  await waitFor(() => {
    expect(router.state.navigation.state).toBe("idle");
  });
  expect(router.state.location.search).toBe("");
  expect(search).toHaveValue("");
  fill("hero");
  enter();
  await land("?q=hero");
  await act(() => router.navigate(-1));
  await waitFor(() => {
    expect(search).toHaveValue("");
  });
});

it("sends a search again after another navigation cancelled it", async () => {
  const { router, search, type, fill, enter, land } = await slowFilters();
  fireEvent.change(type, { target: { value: "guide" } });
  fill("pat");
  enter();
  // A News link while the search loads: the same address without filters.
  await act(() => router.navigate("/games/fixture-game/news"));
  expect(search).toHaveValue("");
  expect(type).toHaveValue("");
  fill("pat");
  enter();
  await land("?q=pat");
});

it("follows Back to the same filters while another search loads", async () => {
  const { router, search, fill, enter } = await slowFilters();
  const settles = () =>
    waitFor(() => {
      expect(router.state.navigation.state).toBe("idle");
    });
  fill("pat");
  enter();
  fill("");
  enter();
  await settles();
  fill("hero");
  enter();
  await waitFor(() => {
    expect(router.state.navigation.location?.search).toBe("?q=hero");
  });
  act(() => {
    void router.navigate(-1);
  });
  await settles();
  expect(router.state.location.search).toBe("");
  expect(search).toHaveValue("");
});

it.each(["/", "/ru"])(
  "shows loading cards while a filter loads under %s",
  async (basename) => {
    let finish = () => {};
    const router = createMemoryRouter(
      [
        {
          path: "/games/:slug/news",
          loader: async ({ request }) => {
            if (new URL(request.url).searchParams.get("kind"))
              await new Promise<void>((done) => {
                finish = done;
              });
            return { page: pages.get(""), slug: "fixture-game", origin: "" };
          },
          element: <NewsIndex />,
        },
      ],
      {
        basename,
        initialEntries: [
          `${basename === "/" ? "" : basename}/games/fixture-game/news`,
        ],
      },
    );
    const { container } = render(<RouterProvider router={router} />);
    fireEvent.change(await screen.findByLabelText("Reading type"), {
      target: { value: "update" },
    });
    await waitFor(() => {
      expect(container.querySelector(".skeleton")).not.toBeNull();
    });
    finish();
    expect(await screen.findAllByRole("article")).toHaveLength(4);
    expect(container.querySelector(".skeleton")).toBeNull();
  },
);

it("offers to clear the filters only when filters hid everything", async () => {
  const saved = new Map(pages);
  pages.set("", { items: [], next: "" });
  try {
    const { router } = show("/games/fixture-game/news?kind=patch");
    fireEvent.click(
      await screen.findByRole("button", { name: "Clear filters" }),
    );
    await waitFor(() => {
      expect(router.state.location.search).toBe("");
    });
    expect(screen.getByLabelText("Search articles")).toHaveFocus();
    expect(
      await screen.findByRole("heading", { name: "No articles yet" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "See the game page" }),
    ).toHaveAttribute("href", "/games/fixture-game");
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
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
  // Read from the API, not the page's loader, whose failure would replace
  // the list.
  expect(loads).toEqual([""]);
  expect(get).toHaveBeenCalledWith(
    "/games/fixture-game/news?after=cursor-2",
    expect.anything(),
  );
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
  await screen.findAllByRole("article");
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

it("keeps the list when Load more fails, and tries again", async () => {
  vi.mocked(get).mockRejectedValueOnce(new Error("offline"));
  show();
  const more = await screen.findByRole("link", { name: "Load more" });
  fireEvent.click(more);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "More articles couldn’t load. Try again.",
  );
  expect(screen.getAllByRole("article")).toHaveLength(4);
  fireEvent.click(more);
  await waitFor(() => {
    expect(screen.getAllByRole("article")).toHaveLength(6);
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

function fail(path: string, status: number) {
  let failing = true;
  const router = createMemoryRouter(
    ["/games/:slug/news", "/games/:slug/news/:article"].map((route) => ({
      path: route,
      loader: () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- the loaders throw Responses.
        if (failing) throw new Response("private detail", { status });
        return { page: pages.get(""), slug: "fixture-game", origin: "" };
      },
      element: <NewsIndex />,
      errorElement: <NewsError />,
    })),
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return () => {
    failing = false;
  };
}
it("keeps the filters when News could not load, and tries again", async () => {
  const recover = fail("/games/fixture-game/news?kind=patch", 503);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "News could not be loaded",
  );
  expect(screen.getByLabelText("Reading type")).toHaveValue("patch");
  expect(screen.queryByText(/private detail/)).toBeNull();
  recover();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findAllByRole("article")).toHaveLength(4);
});
it("leads back to the filtered list from an article that is gone", async () => {
  fail("/games/fixture-game/news/gone?kind=patch", 404);
  expect(
    await screen.findByRole("heading", {
      level: 1,
      name: "This article is unavailable",
    }),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Back to news & guides" }),
  ).toHaveAttribute("href", "/games/fixture-game/news?kind=patch");
  expect(screen.queryByRole("button")).toBeNull();
});
