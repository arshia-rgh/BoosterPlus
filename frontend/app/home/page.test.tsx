import { act, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  useSearchParams,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { defaultHome } from "../site/content";
import type { Listing } from "../catalog/model";
import * as api from "../identity/api";
import { HomePage, type HomeData } from "./page";
import type { HomeLadder } from "./climb";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(() => new Promise(() => undefined)),
}));
const data = vi.hoisted(() => ({
  promotions: null as unknown[] | null,
  paths: [] as string[],
  // Like the real hook, a result keeps its identity until its data changes.
  results: new Map<string, { source: unknown; result: unknown }>(),
}));
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => {
    data.paths.push(path);
    if (data.paths.length > 500)
      throw new Error("useResource called 500 times: a render loop");
    const kept = data.results.get(path);
    if (kept?.source === data.promotions) return kept.result;
    const result = {
      data: data.promotions && {
        game_id: "g",
        release_id: "r",
        capabilities: [],
        promotions: data.promotions,
      },
      error: null,
      loading: false,
      reload: vi.fn(),
    };
    data.results.set(path, { source: data.promotions, result });
    return result;
  },
}));

const game = (slug: string, name: string, live: boolean) =>
  ({
    id: slug,
    slug,
    name,
    description: "",
    asset: "",
    asset_alt: "",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    intake_enabled: true,
    capabilities: (["boost", "accounts", "shop", "news"] as const).map(
      (service) => ({
        service,
        state: live ? ("active" as const) : ("off" as const),
        description: "",
        reason: "",
      }),
    ),
  }) satisfies Listing["games"][number];

const mlbb = game("mobile-legends", "Mobile Legends", true);
const dota = game("dota-2", "Dota 2", false);
const wow = game("world-of-warcraft", "World of Warcraft", false);
const catalog: Listing = { next: "", games: [mlbb, dota, wow] };

const ranks = [
  "Warrior",
  "Elite",
  "Master",
  "Grandmaster",
  "Epic",
  "Legend",
  "Mythic",
].map((name) => ({ key: name.toLowerCase(), name }));
const ladder = (priced = false): HomeLadder => ({
  ranks,
  order: {
    service: "rank_boost",
    path: "/games/mobile-legends/boost/rank_boost",
    releaseID: "release-1",
    from: "from_rank",
    to: "to_rank",
    fromUnits: "",
    toUnits: "",
    priced,
    defaults: {},
  },
});
const base: HomeData = {
  ...defaultHome,
  defaultContent: true,
  catalog,
  ladder: ladder(),
  homeGame: { slug: "mobile-legends", services: ["boost", "accounts", "shop"] },
};

function show(content: HomeData = base) {
  const router = createMemoryRouter(
    [
      { path: "/", element: <HomePage loaderData={content} /> },
      { path: "*", element: <p>Configurator</p> },
    ],
    { initialEntries: ["/"] },
  );
  const view = render(<RouterProvider router={router} />);
  return { router, ...view };
}

beforeEach(() => {
  data.promotions = null;
  data.paths = [];
  data.results.clear();
  vi.mocked(api.post).mockClear();
});
afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

it("leads with the game rail and the selected game's portal, its state and two actions (R-032, §7.4)", () => {
  show();
  const title = screen.getByRole("heading", { level: 1 });
  expect(title).toHaveTextContent(
    "Boosts, in\u2011game items and accounts for MLBB.",
  );
  const rail = screen.getByRole("navigation", { name: "Choose a game" });
  const items = within(rail).getAllByRole("link");
  expect(items.map((item) => item.textContent)).toEqual([
    "Mobile LegendsOpen now",
    "Dota 2Not open yet",
    "World of WarcraftNot open yet",
  ]);
  expect(items[0]).toHaveAttribute("aria-current", "true");
  expect(items[0]).toHaveAttribute("href", "/");
  expect(items[1]).toHaveAttribute("href", "/?game=dota-2");
  const hero = title.closest("section");
  if (!hero) throw new Error("expected the hero");
  expect(
    within(hero).getByRole("link", { name: "Build a climb" }),
  ).toHaveAttribute("href", "/games/mobile-legends/boost/rank_boost");
  expect(
    within(hero).getByRole("link", { name: "Open the shop" }),
  ).toBeInTheDocument();
  expect(within(hero).queryByRole("link", { name: "Browse accounts" })).toBe(
    null,
  );
});

it.each([
  // Row 12 of 20: centred at 577, the nearest whole-row start that keeps it
  // clear of the 8 px top and 40 px end padding is row 10's (558 - 8).
  [11, 300, 550],
  // The last row: no whole-row start keeps it clear of the 40 px end
  // padding, so the list opens at its end.
  [19, 300, 980],
  // In a 270 px list the end padding decides both: row 12 centres at 592,
  // nearer row 11's start (612) than row 10's (550)...
  [11, 270, 612],
  // ...and the last row's nearest start (984) would put it under the fade,
  // so the list opens at its end (1010).
  [19, 270, 1010],
])(
  "scrolls the desktop rail, not the page, to selected row %i in a %i px list on a whole row (#692)",
  (selected, height, expected) => {
    // jsdom has no layout: 20 rows 62 px apart in the list (padded
    // slugs keep the rail's order the index order).
    const pad = (index: number) => String(index).padStart(2, "0");
    const games = Array.from({ length: 20 }, (_, index) =>
      game(`game-${pad(index)}`, `Game ${pad(index)}`, true),
    );
    let top = 0;
    const computed = window.getComputedStyle.bind(window);
    const spies = [
      // jsdom loads no home.css: give the list its real scroll padding
      // (8 px under the label, 40 px over the fade).
      vi
        .spyOn(window, "getComputedStyle")
        .mockImplementation((element, pseudo) => {
          const style = computed(element, pseudo);
          if (element.tagName !== "UL") return style;
          return new Proxy(style, {
            get: (target, key) => {
              if (key === "scrollPaddingBlockStart") return "8px";
              if (key === "scrollPaddingBlockEnd") return "40px";
              const value: unknown = Reflect.get(target, key);
              return typeof value === "function"
                ? (value as (...args: unknown[]) => unknown).bind(target)
                : value;
            },
          });
        }),
      vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(1280),
      vi
        .spyOn(Element.prototype, "clientHeight", "get")
        .mockReturnValue(height),
      vi
        .spyOn(Element.prototype, "scrollTop", "get")
        .mockImplementation(() => top),
      vi
        .spyOn(Element.prototype, "scrollTop", "set")
        .mockImplementation((value: number) => {
          top = value;
        }),
      vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: Element) {
          const row = this.closest("li");
          const index = row?.parentElement
            ? [...row.parentElement.children].indexOf(row)
            : -1;
          const y = this.tagName === "UL" ? 0 : index * 62 - top;
          const size = this.tagName === "UL" ? height : 58;
          return DOMRect.fromRect({ x: 0, y, width: 200, height: size });
        }),
    ];
    try {
      show({
        ...base,
        catalog: { next: "", games },
        homeGame: { slug: `game-${pad(selected)}`, services: ["boost"] },
      });
      expect(top).toBe(expected);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  },
);

it("shows a closed game's portal with a notice, greyed ranks and nothing to order", () => {
  show({
    ...base,
    ladder: { ranks },
    homeGame: { slug: "dota-2", services: [] },
  });
  const hero = screen.getByRole("heading", { level: 1 }).closest("section");
  if (!hero) throw new Error("expected the hero");
  expect(hero).toHaveTextContent("Dota 2 is not open yet.");
  expect(hero).toHaveTextContent("Mobile Legends is open now.");
  expect(within(hero).queryByRole("link", { name: "Build a climb" })).toBe(
    null,
  );
  const ladderSet = screen.getByRole("group", { name: "Dota 2 ranks" });
  expect(ladderSet).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Build this climb" }),
  ).toBeDisabled();
  expect(
    screen.getByText("Dota 2 is not open yet.", { selector: "span" }),
  ).toBeInTheDocument();
  // No services, offers or price for a closed game.
  expect(screen.queryByRole("heading", { name: /What PLAYORA does/ })).toBe(
    null,
  );
  expect(screen.queryByRole("heading", { name: "Featured offers" })).toBe(null);
  expect(api.post).not.toHaveBeenCalled();
});

it("starts on the board's example climb and waits for the configurator's price when it needs more answers", () => {
  show();
  const climb = screen
    .getByRole("heading", {
      name: "See a climb before you build it",
    })
    .closest("section");
  if (!climb) throw new Error("expected the climb");
  const summary = climb.querySelector(".home-summary");
  expect(summary).toHaveTextContent("FromMaster");
  expect(summary).toHaveTextContent("ToLegend");
  expect(summary).toHaveTextContent("Priced in the next step");
  expect(api.post).not.toHaveBeenCalled();
  expect(
    climb.querySelector('[data-mark="now"] .home-rank-name'),
  ).toHaveTextContent("Master");
  expect(climb.querySelectorAll('[data-mark="span"]')).toHaveLength(2);
});

it("asks the catalog for an estimate when the ranks alone price the climb (D5)", () => {
  vi.useFakeTimers();
  show({ ...base, ladder: ladder(true) });
  act(() => {
    vi.advanceTimersByTime(1000);
  });
  vi.useRealTimers();
  expect(api.post).toHaveBeenCalledWith(
    "/catalog/games/mobile-legends/estimate",
    expect.objectContaining({
      answers: expect.objectContaining({
        from_rank: "master",
        to_rank: "legend",
      }) as unknown,
    }),
    expect.anything(),
  );
});

it("picks the current rank, then the goal, and hands the visitor's pair to the configurator", async () => {
  const { router } = show();
  const group = screen.getByRole("group", { name: "Mobile Legends ranks" });
  fireEvent.click(screen.getByRole("button", { name: "Now" }));
  const elite = within(group).getByRole("radio", { name: /Elite/ });
  elite.focus();
  fireEvent.click(elite);
  // Choosing the current rank moves on to the goal, and focus goes with it
  // (the Elite radio is now disabled).
  expect(screen.getByRole("button", { name: "Goal" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(document.activeElement).toBe(
    within(group).getByRole("radio", { checked: true }),
  );
  fireEvent.click(within(group).getByRole("radio", { name: /Legend/ }));
  const summary = document.querySelector(".home-summary");
  expect(summary).toHaveTextContent("FromElite");
  expect(summary).toHaveTextContent("ToLegend");
  // Ranks at or below the current one cannot be the goal.
  expect(within(group).getByRole("radio", { name: /Warrior/ })).toBeDisabled();
  await act(async () => {
    fireEvent.click(screen.getByRole("link", { name: "Build this climb" }));
    await Promise.resolve();
  });
  expect(router.state.location.pathname).toBe(
    "/games/mobile-legends/boost/rank_boost",
  );
  expect(router.state.location.state).toEqual({
    climbChoice: {
      service: "rank_boost",
      answers: { from_rank: "elite", to_rank: "legend" },
      example: false,
    },
  });
});

it("walks the current rank by arrow keys without leaving Now", () => {
  show();
  const group = screen.getByRole("group", { name: "Mobile Legends ranks" });
  fireEvent.click(screen.getByRole("button", { name: "Now" }));
  const elite = within(group).getByRole("radio", { name: /Elite/ });
  // An arrow key moves the choice (the browser checks the next radio).
  fireEvent.keyDown(elite, { key: "ArrowRight" });
  fireEvent.click(elite);
  fireEvent.keyUp(elite, { key: "ArrowRight" });
  expect(screen.getByRole("button", { name: "Now" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(elite).toBeEnabled();
  expect(document.querySelector(".home-summary")).toHaveTextContent(
    "FromElite",
  );
});

it("shows up to four active featured offers, each price in the money slot", async () => {
  const day = 86_400_000;
  const offer = (key: string, extra: Record<string, unknown> = {}) => ({
    key,
    title: `Offer ${key}`,
    description: "",
    service: "boost",
    target: "package",
    package: `pack-${key}`,
    release_id: "r",
    currency: "USD",
    amount_minor: "2490",
    starts_at: new Date(Date.now() - day).toISOString(),
    priority: 1,
    indicative: false,
    ...extra,
  });
  data.promotions = [
    offer("a", { remaining: 3, original_minor: "2990" }),
    offer("news", { service: "news", target: "news", article_slug: "x" }),
    offer("gone", { remaining: 0 }),
    offer("ended", { ends_at: new Date(Date.now() - 1000).toISOString() }),
    offer("b"),
    offer("c"),
    offer("d"),
    offer("e"),
  ];
  await act(async () => {
    show();
    await Promise.resolve();
  });
  expect(data.paths).toContain(
    "/catalog/games/mobile-legends/discovery?metrics=off",
  );
  const section = screen
    .getByRole("heading", { name: "Featured offers" })
    .closest("section");
  if (!section) throw new Error("expected the offers");
  const cards = section.querySelectorAll(".home-offer");
  expect(cards).toHaveLength(4);
  const [first] = cards;
  if (!first) throw new Error("expected a card");
  expect(within(first as HTMLElement).getByRole("link")).toHaveAttribute(
    "href",
    "/games/mobile-legends/packages/pack-a",
  );
  expect(first.querySelector(".home-money")).toHaveTextContent(
    "USD 24.90 Original price USD 29.90",
  );
  expect(first).toHaveTextContent("3 remaining");
  // Offers of a service that is not active stay out (card #456).
  for (const gone of ["Offer news", "Offer gone", "Offer ended"])
    expect(screen.queryByText(gone)).toBeNull();
  expect(
    within(section).getByRole("link", { name: "All Mobile Legends offers" }),
  ).toHaveAttribute("href", "/games/mobile-legends");
});

it("leaves the offers band out when nothing is curated or priced", () => {
  show();
  expect(screen.queryByRole("heading", { name: "Featured offers" })).toBeNull();
});

it("says which games are open from their real states", () => {
  show();
  const wallet = screen
    .getByRole("heading", { name: "Every game, one wallet" })
    .closest("section");
  expect(wallet).toHaveTextContent("Mobile Legends is open now.");
  expect(wallet).toHaveTextContent(
    "Dota 2 and World of Warcraft are not open yet. Each has its own ranks and services",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Which games are open?" }),
  );
  expect(
    screen.getByRole("region", { name: "Which games are open?" }),
  ).toHaveTextContent(
    "Mobile Legends is open now. Every other game shows Not open yet or Paused.",
  );
});

it("starts with every question closed and opens one answer at a time", () => {
  show();
  const first = screen.getByRole("button", { name: "How do I pay?" });
  expect(first).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(first);
  expect(first).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(
    screen.getByRole("button", { name: "Can I talk to my booster?" }),
  );
  expect(first).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.getByRole("region", { name: "Can I talk to my booster?" }),
  ).toBeVisible();
});

it("says 24/7 only when the site content does (R-036)", () => {
  const { unmount } = show({ ...base, support_hours: "Weekdays" });
  expect(screen.queryByText("Support answers 24/7")).toBeNull();
  unmount();
  show({ ...base, support_hours: "24/7" });
  expect(screen.getByText("Support answers 24/7")).toBeInTheDocument();
});

it("starts selling only while the game takes accounts", () => {
  const { unmount } = show();
  // #603: the banner's game arrives chosen, so the seller skips the chooser.
  expect(screen.getByRole("link", { name: "Start selling" })).toHaveAttribute(
    "href",
    "/sell/new?slug=mobile-legends",
  );
  unmount();
  // An open game that takes no accounts has no sell banner at all.
  const paused = show({
    ...base,
    catalog: { next: "", games: [{ ...mlbb, intake_enabled: false }] },
  });
  expect(screen.queryByRole("heading", { name: /^Sell your/ })).toBeNull();
  paused.unmount();
  // A game not open yet says its accounts open with it.
  show({ ...base, homeGame: { slug: "dota-2", services: [] } });
  expect(screen.queryByRole("link", { name: "Start selling" })).toBeNull();
  expect(
    screen.getByText(/Dota 2 is not open yet, so it takes no accounts\./),
  ).toBeInTheDocument();
});

it("pauses the portal's motion, and keeps it still with Animated scenes off (#524)", () => {
  const { unmount } = show();
  const hero = document.querySelector(".home-hero");
  fireEvent.click(
    screen.getByRole("button", { name: "Pause background motion" }),
  );
  expect(hero).toHaveAttribute("data-paused", "true");
  expect(
    screen.getByRole("button", { name: "Play background motion" }),
  ).toBeInTheDocument();
  unmount();
  window.localStorage.setItem("playora.scenes", "off");
  show();
  expect(document.querySelector(".home-hero")).toHaveAttribute(
    "data-still",
    "true",
  );
});

it("stops and restarts the portal's motion when Animated scenes changes on the open page (#605)", () => {
  // The gate hears other tabs once matchMedia exists (jsdom has none);
  // afterEach removes the stub.
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  // Another tab changing the setting: the store, then the storage event.
  const change = (value: string) => {
    act(() => {
      window.localStorage.setItem("playora.scenes", value);
      window.dispatchEvent(
        new StorageEvent("storage", { key: "playora.scenes" }),
      );
    });
  };
  show();
  const hero = document.querySelector(".home-hero");
  const pause = screen.getByRole("button", {
    name: "Pause background motion",
  });
  expect(hero).not.toHaveAttribute("data-still");
  change("off");
  expect(hero).toHaveAttribute("data-still", "true");
  expect(pause).toHaveAttribute("data-still", "true");
  change("on");
  expect(hero).not.toHaveAttribute("data-still");
  expect(pause).not.toHaveAttribute("data-still");
});

it("draws a game's collage and sell art only when staff approved it (#374)", () => {
  const approved = {
    ...base,
    catalog: {
      ...catalog,
      games: [
        { ...mlbb, art_approved: true },
        { ...dota, art_approved: true },
        wow,
      ],
    },
  };
  const unapproved = show();
  // Not approved: the service cards draw no skin art either.
  expect(unapproved.container.querySelector(".home-service img")).toBe(null);
  unapproved.unmount();
  const { container, unmount } = show(approved);
  expect(container.querySelector(".home-service img")).not.toBe(null);
  const tile = (slug: string) =>
    container.querySelector(`.home-tile[data-game="${slug}"]`);
  expect(tile("mobile-legends")?.querySelector("img")).not.toBe(null);
  // Approved but not open: drawn, and greyed by data-closed.
  expect(tile("dota-2")?.querySelector("img")).not.toBe(null);
  expect(tile("dota-2")).toHaveAttribute("data-closed");
  // Not approved: the tile keeps its place and glow, with no picture.
  expect(tile("world-of-warcraft")).not.toBe(null);
  expect(tile("world-of-warcraft")?.querySelector("img")).toBe(null);
  expect(
    screen.getByRole("img", { name: /^Artwork from/ }),
  ).toHaveAccessibleName("Artwork from Mobile Legends and Dota 2");
  unmount();
  const closed = show({
    ...approved,
    homeGame: { slug: "world-of-warcraft", services: [] },
  });
  expect(closed.container.querySelector(".home-sell img")).toBe(null);
});

it("lets the rail pictures a phone doesn't show wait (#1118)", () => {
  const games = [mlbb, dota, wow].map((game) => ({
    ...game,
    art_approved: true,
  }));
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter([
        {
          path: "/",
          element: (
            <HomePage
              loaderData={{ ...base, catalog: { ...catalog, games } }}
            />
          ),
        },
      ])}
    />,
  );
  expect(
    [...container.querySelectorAll(".home-rail-thumb img")].map((image) =>
      image.getAttribute("loading"),
    ),
  ).toEqual([null, null, "lazy"]);
});

it("fades the last game's art out when the next game has none", async () => {
  const games = {
    ...catalog,
    games: [{ ...mlbb, art_approved: true }, dota, wow],
  };
  function Switching() {
    const [params] = useSearchParams();
    const slug = params.get("game");
    return (
      <HomePage
        loaderData={{
          ...base,
          catalog: games,
          ...(slug ? { homeGame: { slug, services: [] } } : {}),
        }}
      />
    );
  }
  const router = createMemoryRouter([{ path: "/", element: <Switching /> }]);
  const { container } = render(<RouterProvider router={router} />);
  expect(container.querySelectorAll(".home-portal-art")).toHaveLength(1);
  // Phones load the slice, and only that one is preloaded (#1118).
  const phone = "(max-width: 480px)";
  expect(
    [...container.querySelectorAll(".home-portal-layer source")].map(
      (source) => [
        source.getAttribute("media"),
        /-banner-(phone|1920)/.exec(source.getAttribute("srcset") ?? "")?.[1],
      ],
    ),
  ).toEqual([
    [phone, "phone"],
    [phone, "phone"],
    [null, "1920"],
  ]);
  const preloads = [
    ...document.head.querySelectorAll(
      'link[rel="preload"][href*="mlbb-banner"]',
    ),
  ];
  expect(preloads.map((link) => link.getAttribute("media"))).toEqual([
    phone,
    `not all and ${phone}`,
  ]);
  // Nothing is announced on first render, only after a switch (#373).
  const said = () => container.querySelector('.home-hero [role="status"]');
  expect(said()).toBeEmptyDOMElement();
  await act(() => router.navigate("/?game=dota-2"));
  expect(said()).toHaveTextContent("Dota 2: Not open yet");
  // The old art fades out over the glow, then goes.
  const leaving = container.querySelectorAll(".home-portal-layer");
  expect(leaving).toHaveLength(1);
  expect(leaving[0]).toHaveAttribute("data-leave");
  // jsdom has no AnimationEvent, so React listens for the prefixed name.
  fireEvent(
    leaving[0] as Element,
    new Event("webkitAnimationEnd", { bubbles: true }),
  );
  expect(container.querySelectorAll(".home-portal-art")).toHaveLength(0);
});

it("says boosting is off, not the game, when an open game has no climb to order", () => {
  show({ ...base, ladder: { ranks: ladder().ranks } });
  const band = document.querySelector(".home-climb") as HTMLElement;
  expect(band).toHaveTextContent(
    "Boosting for Mobile Legends is not available right now.",
  );
  expect(band).not.toHaveTextContent(/not open yet/i);
});

it("says a paused game is paused in the climb band and sell banner, not that it is not open", () => {
  show({
    ...base,
    catalog: { ...catalog, games: [{ ...mlbb, paused: true }, dota, wow] },
    ladder: { ranks: ladder().ranks },
  });
  const band = document.querySelector(".home-climb") as HTMLElement;
  expect(band).toHaveTextContent("Mobile Legends is paused for now.");
  expect(band).not.toHaveTextContent(/not open yet/i);
  expect(
    screen.getByText(
      "Mobile Legends is paused for now, so it takes no accounts.",
    ),
  ).toBeInTheDocument();
});

it("names Mobile Legends goods only on Mobile Legends (#372)", () => {
  const open = (slug: string, name: string) => game(slug, name, true);
  const lol = open("league-of-legends", "League of Legends");
  const { unmount } = show();
  expect(document.querySelector(".home-services")).toHaveTextContent(
    "Diamonds",
  );
  unmount();
  show({
    ...base,
    catalog: { ...catalog, games: [lol, mlbb] },
    homeGame: { slug: lol.slug, services: ["boost", "accounts", "shop"] },
  });
  const cards = document.querySelector(".home-services") as HTMLElement;
  expect(cards).toHaveTextContent("In-game currency");
  expect(cards).not.toHaveTextContent(/Diamonds|heroes/);
});

it("keeps the sections in the board's order", () => {
  show();
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    "See a climb before you build it",
    "What PLAYORA does for MLBB players",
    "Every game, one wallet",
    "How buying works",
    "Our promises",
    "Sell your Mobile Legends account",
    "Questions",
  ]);
});

it("stays honest when no game is listed", () => {
  show({ ...defaultHome, catalog: { next: "", games: [] } });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Boosts, in\u2011game items and accounts.",
  );
  expect(screen.getByText("No games are open yet.")).toBeInTheDocument();
});

it("names the game in Arabic, isolated in its own direction", async () => {
  const resources = await loadResources("ar", ["home", "catalog"]);
  render(
    <I18nProvider locale="ar" resources={resources}>
      <RouterProvider
        router={createMemoryRouter([
          { path: "/", element: <HomePage loaderData={base} /> },
        ])}
      />
    </I18nProvider>,
  );
  const title = screen.getByRole("heading", { level: 1 });
  expect(title).toHaveTextContent(
    "رفع التصنيف والعناصر داخل اللعبة والحسابات في MLBB.",
  );
  expect(title.querySelector("bdi")).toHaveTextContent("MLBB");
  expect(
    screen.getByRole("heading", { name: "كل الألعاب، محفظة واحدة" }),
  ).toBeInTheDocument();
});
