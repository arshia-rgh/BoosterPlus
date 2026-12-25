import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, Link, Outlet, RouterProvider } from "react-router";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import { GameShell, GameContentError, GameUnavailable } from "./game-shell";
import { GameBand } from "./game-band";
import { RouteFocus } from "../ui/route-focus";
import { emptyConfiguration, type Release } from "./model";
vi.mock("../orders/favorites", () => ({
  FavoriteButton: ({ kind, slug }: { kind: string; slug: string }) => (
    <span data-testid="favorite">{`${kind}:${slug}`}</span>
  ),
}));
const release: Release = {
  id: "r",
  game_id: "g",
  slug: "example",
  version: 1,
  paused: true,
  created_at: "2026-09-25T00:00:00Z",
  configuration: {
    ...emptyConfiguration("Example game"),
    asset: "/game.png",
    asset_alt: "Example game artwork",
    description: "Your published game introduction.",
  },
};
it("opens a focused service page and restores the game introduction on return", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug",
        // The root layout's RouteFocus moves focus to the page h1 (§7.4).
        element: (
          <>
            <RouteFocus />
            <GameShell release={release}>
              <Outlet />
            </GameShell>
          </>
        ),
        children: [
          {
            index: true,
            element: <Link to="services/boost">Configure boost</Link>,
          },
          {
            path: "services/:service",
            element: (
              <>
                <h1>Configure your goal</h1>
                <Link to="/games/example?path=custom">Back to custom</Link>
              </>
            ),
          },
        ],
      },
    ],
    { initialEntries: ["/games/example?path=custom"] },
  );
  render(<RouterProvider router={router} />);
  // ?path=custom is the boosting sub-page: the band with its tabs.
  expect(
    screen.getByRole("navigation", { name: "Example game sections" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { level: 1, name: "Example game boosting" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Configure boost" }));
  const serviceTitle = await screen.findByRole("heading", {
    level: 1,
    name: "Configure your goal",
  });
  expect(serviceTitle).toHaveFocus();
  expect(screen.queryByText("Your published game introduction.")).toBeNull();
  expect(screen.getByText(/Ordering is paused for this game\./)).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Back to custom" }));
  await screen.findByRole("link", { name: "Configure boost" });
  expect(
    screen.getByRole("heading", { level: 1, name: "Example game boosting" }),
  ).toBeVisible();
});
// Release readiness R-11 (10-release-readiness.md): the detail branch used a
// different root element, so opening an item rebuilt <main>. Card #560: a
// detail page has no band (canvas Package/Configurator), but <main> stays.
it("keeps main mounted when a detail page opens and drops the band there", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug",
        element: (
          <GameShell release={release}>
            <Outlet />
          </GameShell>
        ),
        children: [
          {
            index: true,
            element: <Link to="services/boost">Configure boost</Link>,
          },
          { path: "services/:service", element: <h1>Configure your goal</h1> },
        ],
      },
    ],
    { initialEntries: ["/games/example?path=custom"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  const main = container.querySelector("main");
  expect(
    screen.getByRole("navigation", { name: "Example game sections" }),
  ).toBeVisible();
  expect(main).not.toHaveClass("detail-shell");
  fireEvent.click(screen.getByRole("link", { name: "Configure boost" }));
  await screen.findByRole("heading", { level: 1, name: "Configure your goal" });
  expect(container.querySelector("main")).toBe(main);
  expect(main).toHaveClass("detail-shell");
  expect(
    screen.queryByRole("navigation", { name: "Example game sections" }),
  ).toBeNull();
});
it.each([404, 503])(
  "retains game context when a child section fails (%s)",
  async (status) => {
    const router = createMemoryRouter(
      [
        {
          path: "/games/:slug",
          element: (
            <GameShell release={release}>
              <Outlet />
            </GameShell>
          ),
          children: [
            {
              path: "services/:service",
              loader: () => {
                // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as loader HTTP errors.
                throw new Response(null, { status });
              },
              errorElement: <GameContentError />,
            },
          ],
        },
      ],
      { initialEntries: ["/games/example/services/missing"] },
    );
    render(<RouterProvider router={router} />);
    await screen.findByRole("heading", {
      name:
        status === 404
          ? "This option is unavailable"
          : "This section didn’t load",
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      status === 404
        ? "This option is unavailable"
        : "This section didn’t load",
    );
    expect(
      screen.getByRole("link", { name: "Back to game services" }),
    ).toHaveAttribute("href", "/games/example");
    // One notice: red with one button for a failure, plain with only the way back.
    const notice = screen
      .getByRole("link", { name: "Back to game services" })
      .closest(".ui-note");
    expect(notice).toContainElement(screen.getByRole("heading", { level: 1 }));
    expect(notice).toHaveAttribute(
      "data-tone",
      status === 404 ? "neutral" : "danger",
    );
    if (status === 404) {
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    } else {
      expect(screen.getByRole("alert")).toBe(notice);
      expect(screen.getByRole("button", { name: "Try again" })).toHaveAttribute(
        "data-variant",
        "secondary",
      );
    }
  },
);
it.each([404, 503])(
  "offers a bounded recovery if the game itself fails (%s)",
  async (status) => {
    const router = createMemoryRouter(
      [
        {
          path: "/games/:slug",
          loader: () => {
            // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as loader HTTP errors.
            throw new Response(null, { status });
          },
          errorElement: <GameUnavailable />,
        },
      ],
      { initialEntries: ["/games/example"] },
    );
    render(<RouterProvider router={router} />);
    await screen.findByRole("heading", {
      name: status === 404 ? "Game unavailable" : "We couldn't load this game",
    });
    expect(
      screen.getByRole("link", { name: "Choose another game" }),
    ).toHaveAttribute("href", "/games");
  },
);

vi.mock("../ui/motion", () => ({ useMotionPreference: () => "reduced" }));
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    value: vi.fn(),
    configurable: true,
  });
});
afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

it.each(["immediate", "delayed"])(
  "retries a failed child (%s) without losing game identity and focuses the recovered section",
  async (speed) => {
    let attempts = 0;
    let finish: () => void = () => {};
    const pending = new Promise<null>((resolve) => {
      finish = () => {
        resolve(null);
      };
    });
    const router = createMemoryRouter(
      [
        {
          path: "/games/:slug",
          element: (
            <GameShell release={release}>
              <Outlet />
            </GameShell>
          ),
          children: [
            {
              path: "reviews",
              loader: () => {
                if (attempts++ === 0) {
                  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as loader HTTP errors.
                  throw new Response(null, { status: 503 });
                }
                return speed === "delayed" ? pending : null;
              },
              element: <h2>Game reviews</h2>,
              errorElement: <GameContentError />,
            },
          ],
        },
      ],
      { initialEntries: ["/games/example/reviews"] },
    );
    render(<RouterProvider router={router} />);
    const retry = await screen.findByRole("button", {
      name: "Try again",
    });
    const identity = screen.getByRole("heading", { level: 1 });
    retry.focus();
    fireEvent.click(retry);
    if (speed === "delayed") {
      await waitFor(() => expect(retry).toHaveAttribute("aria-busy", "true"));
      expect(
        screen.getByRole("heading", { name: "This section didn’t load" }),
      ).not.toHaveFocus();
      await act(async () => {
        finish();
        await pending;
      });
    }
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Game reviews" }),
      ).toHaveFocus();
    });
    expect(screen.getByRole("heading", { level: 1 })).toBe(identity);
  },
);

it("paints nothing behind the hub: no picture, stage or canvas (R-039)", () => {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug",
        element: (
          <GameShell release={release}>
            <h2>Available services</h2>
          </GameShell>
        ),
      },
    ],
    { initialEntries: ["/games/example"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Example game",
  );
  // The game's name stands alone until licensed key art exists (asset 3).
  expect(container.querySelector("img, canvas, picture")).toBeNull();
  expect(
    container.querySelector(".game-hub-art, .game-backdrop, [data-stage]"),
  ).toBeNull();
});

it("shows a not-open game's hub without its catalog description (card #370)", () => {
  const closed: Release = {
    ...release,
    paused: false,
    configuration: {
      ...release.configuration,
      description: "Boosting is not available for Example game yet.",
      discovery: {
        capabilities: (["boost", "accounts", "shop", "news"] as const).map(
          (service) => ({ service, state: "off", description: "", reason: "" }),
        ),
      },
    },
  };
  const show = (game: Release) =>
    render(
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              path: "/games/:slug",
              element: (
                <GameShell release={game}>
                  <h2>Available services</h2>
                </GameShell>
              ),
            },
          ],
          { initialEntries: ["/games/example"] },
        )}
      />,
    );
  const view = show(closed);
  expect(view.container.querySelector(".game-band-hero .game-lead")).toBeNull();
  expect(view.container).not.toHaveTextContent("not available");
  view.unmount();
  // Paused as a whole without ever opening: still no promise.
  const neverOpened = show({ ...closed, paused: true });
  expect(
    neverOpened.container.querySelector(".game-band-hero .game-lead"),
  ).toBeNull();
  neverOpened.unmount();
  // A paused game that had a service keeps its introduction.
  const paused = show({
    ...closed,
    paused: true,
    configuration: {
      ...closed.configuration,
      discovery: {
        capabilities: (["boost", "accounts", "shop", "news"] as const).map(
          (service) => ({
            service,
            state: service === "boost" ? "paused" : "off",
            description: "",
            reason: service === "boost" ? "Paused." : "",
          }),
        ),
      },
    },
  });
  expect(
    paused.container.querySelector(".game-band-hero .game-lead"),
  ).toHaveTextContent("Boosting is not available for Example game yet.");
});

it("brings the current tab into view on its own scroller, never with scrollIntoView (round 7)", () => {
  // scrollIntoView would move the sequential focus starting point, so the
  // first Tab would skip the skip link and the header.
  const intoView = vi.fn();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    value: intoView,
    configurable: true,
  });
  // The tabs' <nav> is the scroller (card #560): 300 px, Reviews 500 px in.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return this.matches('.game-band-tabs [aria-current="page"]')
        ? new DOMRect(500, 0, 100, 48)
        : new DOMRect(0, 0, 300, 48);
    },
  );
  const scrolled = vi.spyOn(Element.prototype, "scrollLeft", "set");
  try {
    const router = createMemoryRouter(
      [
        {
          path: "*",
          element: (
            <GameBand release={release} section="reviews" title="Reviews" />
          ),
        },
      ],
      { initialEntries: ["/games/example/reviews"] },
    );
    render(<RouterProvider router={router} />);
    expect(intoView).not.toHaveBeenCalled();
    expect(scrolled).toHaveBeenCalledWith(340);
    expect(scrolled.mock.contexts[0]).toBe(
      screen.getByRole("navigation", { name: "Example game sections" }),
    );
  } finally {
    vi.restoreAllMocks();
  }
});
// Card #459 (owner O9): the tabs list only active services, like the header.
// Paused and off services are absent, with no staff reason, and a game with
// nothing open keeps only its Overview and Reviews.
it("lists only a game's active services in the band's tabs", () => {
  const capabilities = (
    [
      ["boost", "active"],
      ["shop", "paused"],
      ["accounts", "off"],
      ["news", "active"],
    ] as const
  ).map(([service, state]) => ({
    service,
    state,
    description: "",
    reason: service === "shop" ? "Restocking this week." : "",
  }));
  const staff: Release = {
    ...release,
    paused: false,
    configuration: { ...release.configuration, discovery: { capabilities } },
  };
  const bar = (value: Release) =>
    render(
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              path: "*",
              element: (
                <GameBand release={value} section="hub" title="Example game" />
              ),
            },
          ],
          { initialEntries: ["/games/example"] },
        )}
      />,
    );
  const links = () =>
    within(screen.getByRole("navigation", { name: "Example game sections" }))
      .getAllByRole("link")
      .map((link) => link.textContent);
  const first = bar(staff);
  expect(links()).toEqual(["Overview", "Boosting", "News", "Reviews"]);
  expect(screen.queryByText(/Restocking/)).toBeNull();
  expect(screen.queryByText(/paused/i)).toBeNull();
  expect(first.container.querySelector('[aria-disabled="true"]')).toBeNull();
  first.unmount();
  const paused = bar({ ...staff, paused: true });
  expect(links()).toEqual(["Overview", "Reviews"]);
  expect(screen.queryByText(/temporarily unavailable/)).toBeNull();
  paused.unmount();
  // A paused section is not a tab (#459), but its crumb still names it.
  render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "*",
            element: (
              <GameBand release={staff} section="shop" title="Example shop" />
            ),
          },
        ],
        { initialEntries: ["/games/example/shop"] },
      )}
    />,
  );
  const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(within(crumbs).getByText("Shop")).toHaveAttribute(
    "aria-current",
    "page",
  );
});
// Card #560: saving a game stays on its hub (the canvas draws no control).
it("keeps the game favourite on the hub band only", () => {
  const band = (section: "hub" | "boost") =>
    render(
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              path: "*",
              element: (
                <GameBand release={release} section={section} title="Title" />
              ),
            },
          ],
          { initialEntries: ["/games/example"] },
        )}
      />,
    );
  const hub = band("hub");
  expect(screen.getByTestId("favorite").textContent).toBe("game:example");
  hub.unmount();
  band("boost");
  expect(screen.queryByTestId("favorite")).toBeNull();
});
// Card #459: the phone edge fade is only for tabs that scroll, so a short
// row (Overview and Reviews) is not faded.
it("fades the band's tabs only while they overflow", () => {
  const observe = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = observe;
      disconnect = vi.fn();
    },
  );
  // Each tab is 100 px wide; the row is as wide as `width`.
  const show = (width: number) => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const row = this.closest(".game-band-tabs");
        return row && row !== this
          ? new DOMRect([...row.children].indexOf(this) * 100, 0, 100, 48)
          : new DOMRect(0, 0, width, 48);
      },
    );
    return render(
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              path: "*",
              element: (
                <GameBand release={release} section="hub" title="Example" />
              ),
            },
          ],
          { initialEntries: ["/games/example"] },
        )}
      />,
    );
  };
  const hidden = () =>
    screen
      .getByRole("navigation", { name: "Example game sections" })
      .style.getPropertyValue("--hidden-end");
  try {
    const wide = show(1000);
    expect(hidden()).toBe("0px");
    wide.unmount();
    show(150);
    expect(Number.parseInt(hidden(), 10)).toBeGreaterThan(0);
    expect(observe).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});

it("marks the staff's English description as English in the hub lead (B2)", () => {
  const router = createMemoryRouter(
    [
      {
        path: "/games/:slug",
        element: (
          <GameShell release={{ ...release, paused: false }}>
            <Outlet />
          </GameShell>
        ),
        children: [{ index: true, element: null }],
      },
    ],
    { initialEntries: ["/games/example"] },
  );
  render(<RouterProvider router={router} />);
  const lead = screen.getByText("Your published game introduction.");
  expect(lead).toHaveAttribute("lang", "en");
  expect(lead.closest(".game-lead")).toHaveAttribute("dir", "auto");
});

it.each(["hub", "shop"] as const)(
  "asks for a phone-sized band picture on phones: %s (#1118)",
  (section) => {
    const router = createMemoryRouter([
      {
        path: "/",
        element: (
          <GameBand
            release={{ ...release, slug: "dota-2", art_approved: true }}
            section={section}
            title="Dota 2"
          />
        ),
      },
    ]);
    const { container } = render(<RouterProvider router={router} />);
    const all = [...container.querySelectorAll(".game-band-art source")];
    const cuts = all.splice(0, section === "hub" ? 2 : 0);
    for (const cut of cuts) {
      expect(cut).toHaveAttribute("media", "(max-width: 440px)");
      expect(cut.getAttribute("srcset")).toMatch(/dota-banner-hub/);
    }
    expect(all).toHaveLength(2);
    for (const source of all) {
      expect(source).not.toHaveAttribute("media");
      expect(source).toHaveAttribute(
        "sizes",
        "(max-width: 480px) 240px, 100vw",
      );
      expect(source.getAttribute("srcset")).toMatch(/ 960w, \S+ 1920w$/);
    }
  },
);
