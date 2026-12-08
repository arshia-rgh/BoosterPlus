import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, Link, Outlet, RouterProvider } from "react-router";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import {
  GameBar,
  GameShell,
  GameContentError,
  GameUnavailable,
} from "./game-shell";
import { RouteFocus } from "../ui/route-focus";
import { emptyConfiguration, type Release } from "./model";
vi.mock("../orders/favorites", () => ({ FavoriteButton: () => null }));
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
  // ?path=custom is the boosting sub-page: game bar, no repeated hero.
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
  expect(screen.getByText("Ordering is paused for this game.")).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Back to custom" }));
  await screen.findByRole("link", { name: "Configure boost" });
  expect(
    screen.getByRole("heading", { level: 1, name: "Example game boosting" }),
  ).toBeVisible();
});
// Release readiness R-11 (10-release-readiness.md): the detail branch used a
// different root element, so opening an item rebuilt the game bar and <main>.
it("keeps the game bar and main mounted when a detail page opens", async () => {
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
  const bar = screen.getByRole("navigation", { name: "Example game sections" });
  expect(main).not.toHaveClass("detail-shell");
  fireEvent.click(screen.getByRole("link", { name: "Configure boost" }));
  await screen.findByRole("heading", { level: 1, name: "Configure your goal" });
  expect(container.querySelector("main")).toBe(main);
  expect(main).toHaveClass("detail-shell");
  expect(
    screen.getByRole("navigation", { name: "Example game sections" }),
  ).toBe(bar);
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
      name: "Retry this section",
    });
    const identity = screen.getByRole("heading", { level: 1 });
    retry.focus();
    fireEvent.click(retry);
    if (speed === "delayed") {
      await waitFor(() => expect(retry).toBeDisabled());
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
  expect(view.container.querySelector(".game-hub-lead")).toBeNull();
  expect(view.container).not.toHaveTextContent("not available");
  view.unmount();
  // Paused as a whole without ever opening: still no promise.
  const neverOpened = show({ ...closed, paused: true });
  expect(neverOpened.container.querySelector(".game-hub-lead")).toBeNull();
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
  expect(paused.container.querySelector(".game-hub-lead")).toHaveTextContent(
    "Boosting is not available for Example game yet.",
  );
});

it("centres the current bar item on its own scroller, never with scrollIntoView (round 7)", () => {
  // scrollIntoView would move the sequential focus starting point, so the
  // first Tab would skip the skip link and the header.
  const intoView = vi.fn();
  const scrollTo = vi.fn();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    value: intoView,
    configurable: true,
  });
  const list = HTMLUListElement.prototype;
  Object.defineProperty(list, "scrollWidth", {
    value: 800,
    configurable: true,
  });
  Object.defineProperty(list, "clientWidth", {
    value: 300,
    configurable: true,
  });
  Object.defineProperty(list, "scrollTo", {
    value: scrollTo,
    configurable: true,
  });
  try {
    const router = createMemoryRouter(
      [{ path: "*", element: <GameBar release={release} /> }],
      { initialEntries: ["/games/example/reviews"] },
    );
    render(<RouterProvider router={router} />);
    expect(intoView).not.toHaveBeenCalled();
    expect(scrollTo).toHaveBeenCalledOnce();
  } finally {
    for (const key of ["scrollWidth", "clientWidth", "scrollTo"])
      Reflect.deleteProperty(list, key);
  }
});
// Card #459 (owner O9): the bar lists only active services, like the header.
// Paused and off services are absent, with no staff reason, and a game with
// nothing open keeps only its own link and Reviews.
it("lists only a game's active services in the game bar", () => {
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
          [{ path: "*", element: <GameBar release={value} /> }],
          { initialEntries: ["/games/example"] },
        )}
      />,
    );
  const links = () =>
    screen
      .getAllByRole("link")
      .map((link) => link.textContent)
      .slice(1);
  const first = bar(staff);
  expect(links()).toEqual(["Boosting", "News", "Reviews"]);
  expect(screen.queryByText(/Restocking/)).toBeNull();
  expect(screen.queryByText(/paused/i)).toBeNull();
  expect(first.container.querySelector('[aria-disabled="true"]')).toBeNull();
  first.unmount();
  bar({ ...staff, paused: true });
  expect(links()).toEqual(["Reviews"]);
  expect(screen.queryByText(/temporarily unavailable/)).toBeNull();
});
// Card #459: the phone edge fade is only for a bar whose links scroll, so a
// short bar (Reviews alone) is not faded.
it("fades the game bar's edges only while its links overflow", () => {
  const observe = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = observe;
      disconnect = vi.fn();
    },
  );
  const list = HTMLUListElement.prototype;
  const show = (scrollWidth: number) => {
    Object.defineProperty(list, "scrollWidth", {
      value: scrollWidth,
      configurable: true,
    });
    Object.defineProperty(list, "clientWidth", {
      value: 300,
      configurable: true,
    });
    return render(
      <RouterProvider
        router={createMemoryRouter(
          [{ path: "*", element: <GameBar release={release} /> }],
          { initialEntries: ["/games/example"] },
        )}
      />,
    );
  };
  try {
    const short = show(300);
    expect(short.container.querySelector("ul")).not.toHaveAttribute(
      "data-overflow",
    );
    short.unmount();
    const long = show(800);
    expect(long.container.querySelector("ul")).toHaveAttribute("data-overflow");
    expect(observe).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    for (const key of ["scrollWidth", "clientWidth"])
      Reflect.deleteProperty(list, key);
  }
});
