import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { useEffect, useState } from "react";
import { renderToString } from "react-dom/server";
import {
  createMemoryRouter,
  RouterProvider,
  useLoaderData,
} from "react-router";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { defaultHome } from "../site/content";
import {
  configurationSchema,
  emptyField,
  type Field,
  type Listing,
  type Release,
} from "../catalog/model";
import * as api from "../identity/api";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import wowPrepared from "../../tests/fixtures/wow-catalog/configuration.json";
import { heroClimbFor, type HeroClimb } from "./hero-climb";
import { HomePage, type HomeData } from "./page";
import { preloadModule, preloadTool } from "./slot";
import { toolViewFor } from "./tool-view";
import { supplierProduct } from "../../tests/fixtures/supplier-shop/data";
import type { PricedItems } from "./prices";
import { setMotionSetting } from "../ui/reduced-motion";

// The server fills the slot's module cache before rendering; so does this.
beforeAll(async () => {
  await Promise.all([
    preloadTool("mobile-legends"),
    preloadTool("dota-2"),
    preloadTool("world-of-warcraft"),
    preloadModule("frame"),
  ]);
});

const climb = heroClimbFor({
  id: "release-1",
  slug: "mobile-legends",
  configuration: configurationSchema.parse(prepared.configuration),
} as Release) as HeroClimb;

vi.mock("../catalog/use-catalog-figures", () => ({
  useCatalogFigures: () => ({}),
}));
const figures = vi.hoisted(() => ({
  value: null as { service_floors?: Record<string, number> } | null,
}));
vi.mock("../catalog/live-figures", async (original) => ({
  ...(await original<typeof import("../catalog/live-figures")>()),
  useLiveFigures: () => figures.value,
}));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(() => new Promise(() => undefined)),
}));
const data = vi.hoisted(() => ({
  reviews: [] as unknown[],
  promotions: null as unknown[] | null,
  paths: [] as string[],
  // Like the real hook, a result keeps its identity between renders until
  // its data changes: the featured clock re-arms on a new snapshot, so a
  // fresh object each render was a render loop wherever the clock ticked
  // between renders (CI run 46187631458 ran out of heap here).
  results: new Map<string, { source: unknown; result: unknown }>(),
}));
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => {
    data.paths.push(path);
    // A render loop fails here, fast, instead of exhausting the heap.
    if (data.paths.length > 500)
      throw new Error("useResource called 500 times: a render loop");
    const source = path.includes("/discovery") ? data.promotions : data.reviews;
    const kept = data.results.get(path);
    if (kept?.source === source) return kept.result;
    const result = {
      data: path.includes("/discovery")
        ? data.promotions && {
            game_id: "g",
            release_id: "r",
            capabilities: [],
            promotions: data.promotions,
          }
        : { items: data.reviews },
      error: null,
      loading: false,
      reload: vi.fn(),
    };
    data.results.set(path, { source, result });
    return result;
  },
}));

const game = (slug: string, name: string, live: boolean, asset = "") =>
  ({
    id: slug,
    slug,
    name,
    description: "",
    asset: asset || `/catalog-assets/game-${slug}-1536.jpg`,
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

const mlbb = game(
  "mobile-legends",
  "Mobile Legends",
  true,
  "/catalog-assets/game-mlbb-1536.jpg",
);
const catalog: Listing = {
  next: "",
  games: [game("dota-2", "Dota 2", false), mlbb, game("wow", "WoW", false)],
};

function show(content: HomeData = { ...defaultHome, catalog }, url = "/") {
  const router = createMemoryRouter(
    [{ path: "/", element: <HomePage loaderData={content} /> }],
    { initialEntries: [url] },
  );
  return render(<RouterProvider router={router} />);
}

/** The home page in a data router, to read the hand-off's navigation state. */
function showWithRouter(content: HomeData) {
  const router = createMemoryRouter(
    [
      { path: "/", element: <HomePage loaderData={content} /> },
      { path: "*", element: <p>Configurator</p> },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  return { router };
}

beforeEach(() => {
  data.reviews = [];
  data.promotions = null;
  data.paths = [];
  data.results.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("leads with the D6 headline, the quiet service links and Build this climb (R-032, D4, D6)", () => {
  const { container } = show({ ...defaultHome, catalog, heroClimb: climb });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Rank boosts, diamonds and accounts for Mobile Legends.",
    }),
  ).toBeInTheDocument();
  const services = screen.getByRole("navigation", {
    name: "Mobile Legends services",
  });
  expect(
    within(services)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Boosting", "/games/mobile-legends/boosting"],
    ["Shop", "/games/mobile-legends/shop"],
    ["Accounts", "/games/mobile-legends/accounts"],
    ["News", "/games/mobile-legends/news"],
  ]);
  // None of the quiet links is a button (D4: never competes with the primary).
  for (const link of within(services).getAllByRole("link"))
    expect(link).not.toHaveAttribute("data-variant");
  const build = screen.getByRole("link", { name: "Build this climb" });
  expect(build).toHaveAttribute(
    "href",
    "/games/mobile-legends/boosting/custom",
  );
  expect(build).toHaveAttribute("data-variant", "primary");
  expect(
    screen.getByRole("link", { name: "Browse packages" }),
  ).not.toHaveAttribute("data-variant");
  // R-001, R-020: no story, stage, painting or canvas on the page.
  expect(
    container.querySelector(".home-story, .stage, canvas, .aperture"),
  ).toBeNull();
  // The only pictures are the rank emblems, the P-4 portal's picture and
  // the four approved service pictures.
  expect(
    [...container.querySelectorAll("img:not([data-rank])")].map((img) =>
      img.getAttribute("src"),
    ),
  ).toEqual([
    "/artwork/portal/mlbb-climb-480.webp",
    "/artwork/service-cards/boosting-card-240.webp",
    "/artwork/service-cards/shop-card-240.webp",
    "/artwork/service-cards/accounts-card-240.webp",
    "/artwork/service-cards/news-card-240.webp",
  ]);
});
it("starts on the example climb with ranks only: no steppers, no price, no request (C-1, D5, hero C)", () => {
  const post = vi.mocked(api.post);
  post.mockClear();
  const { container } = show({ ...defaultHome, catalog, heroClimb: climb });
  expect(screen.getByText("Example climb. Pick your own ranks.")).toBeVisible();
  expect(
    [...container.querySelectorAll(".home-hero .rank-ladder-end")].map(
      (end) => end.textContent,
    ),
  ).toEqual(["Epic V", "Legend V"]);
  // Hero option C: no division or stars steppers; the configurator asks for
  // the stars (PR-3), and the ladder never asks for them here.
  const hero = container.querySelector(".home-hero") as HTMLElement;
  expect(within(hero).queryAllByRole("spinbutton")).toHaveLength(0);
  expect(hero.querySelector(".division-stepper, .number-stepper")).toBeNull();
  expect(hero).not.toHaveTextContent(/Add your current stars/);
  // No price element of any kind, and nothing is ever requested.
  expect(
    hero.querySelector(
      ".home-hero-estimate, [data-money], [data-money-slot], [data-money-card]",
    ),
  ).toBeNull();
  expect(hero).not.toHaveTextContent(/USD|from \$|estimate/i);
  expect(post).not.toHaveBeenCalled();
});

it("carries the visitor's rank pair, without stars, to the configurator", () => {
  const { router } = showWithRouter({
    ...defaultHome,
    catalog,
    heroClimb: climb,
  });
  fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
  const mythic = screen
    .getAllByRole("option")
    .find((option) => option.getAttribute("aria-label") === "Mythic");
  if (!mythic) throw new Error("expected a Mythic stop");
  fireEvent.click(mythic);
  fireEvent.click(screen.getByRole("link", { name: "Build this climb" }));
  const state = router.state.location.state as {
    climbChoice: { answers: Record<string, string>; example: boolean };
  };
  expect(state.climbChoice.example).toBe(false);
  expect(Object.keys(state.climbChoice.answers).sort()).toEqual(
    [climb.rule.from, climb.rule.to].sort(),
  );
});

it("leans the plate toward a mouse over it, not one elsewhere in the hero or a touch, and nods at a chosen rank, not a preview", () => {
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 0;
  });
  const { container } = show({ ...defaultHome, catalog, heroClimb: climb });
  const pair = container.querySelector(".home-pair") as HTMLElement;
  const hero = container.querySelector(".home-hero") as HTMLElement;
  pair.getBoundingClientRect = () => new DOMRect(100, 100, 200, 200);
  const read = (name: string) => pair.style.getPropertyValue(name);
  const move = (pointerType: string, clientX: number, clientY: number) => {
    const event = new MouseEvent("pointermove", {
      bubbles: true,
      clientX,
      clientY,
    });
    Object.defineProperty(event, "pointerType", { value: pointerType });
    hero.dispatchEvent(event);
  };
  // A touch drag is a scroll: the plate keeps its CSS pose.
  move("touch", 250, 150);
  expect([read("--px"), read("--py")]).toEqual(["", ""]);
  // So does a mouse over the headline.
  move("mouse", 40, 150);
  expect([read("--px"), read("--py"), pair.dataset.float]).toEqual([
    "",
    "",
    undefined,
  ]);
  move("mouse", 250, 150);
  expect([read("--px"), read("--py")]).toEqual(["0.500", "-0.500"]);
  // Off the plate, still in the hero: back to rest.
  move("mouse", 40, 150);
  expect([read("--px"), read("--py"), pair.dataset.float]).toEqual([
    "",
    "",
    "rest",
  ]);
  fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
  const mythic = screen
    .getAllByRole("option")
    .find((option) => option.getAttribute("aria-label") === "Mythic");
  if (!mythic) throw new Error("expected a Mythic stop");
  fireEvent.focus(mythic);
  expect(read("--nx")).toBe("");
  fireEvent.click(mythic);
  expect([read("--nx"), read("--ny")]).toEqual(["-0.4", "0.4"]);
});

it("previews a focused stop in the pair without choosing it, one stroke piece per rank climbed", () => {
  vi.useFakeTimers();
  try {
    const { container } = show({ ...defaultHome, catalog, heroClimb: climb });
    const pair = container.querySelector(".home-pair") as HTMLElement;
    const goal = () =>
      pair
        .querySelector('[data-pair-end="goal"] img')
        ?.getAttribute("data-rank");
    const pieces = () => pair.querySelectorAll(".home-pair-stroke line").length;
    // The example climb, Epic V to Legend V: one rank, one piece, no words.
    expect([goal(), pieces(), pair.textContent]).toEqual(["legend", 1, ""]);
    fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
    const stop = (name: string) => {
      const found = screen
        .getAllByRole("option")
        .find((option) => option.getAttribute("aria-label") === name);
      if (!found) throw new Error(`expected a ${name} stop`);
      return found;
    };
    fireEvent.focus(stop("Mythical Glory"));
    act(() => {
      vi.runAllTimers();
    });
    expect([goal(), pieces(), pair.dataset.preview]).toEqual([
      "glory",
      4,
      "goal",
    ]);
    // The track and the climb are untouched by a preview.
    expect(stop("Legend")).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText("Example climb. Pick your own ranks."),
    ).toBeVisible();
    // A stop below the current rank previews nothing.
    fireEvent.focus(stop("Warrior"));
    act(() => {
      vi.runAllTimers();
    });
    expect([goal(), pair.dataset.preview]).toEqual(["legend", undefined]);
    fireEvent.focus(stop("Mythic"));
    fireEvent.blur(stop("Mythic"));
    act(() => {
      vi.runAllTimers();
    });
    expect([goal(), pair.dataset.preview]).toEqual(["legend", undefined]);
    // Choosing it ends the preview on the chosen rank.
    fireEvent.click(stop("Mythic"));
    act(() => {
      vi.runAllTimers();
    });
    expect([goal(), pieces(), pair.dataset.preview]).toEqual([
      "mythic",
      2,
      undefined,
    ]);
  } finally {
    vi.useRealTimers();
  }
});
it("makes the climb the visitor's own once an end changes", () => {
  show({ ...defaultHome, catalog, heroClimb: climb });
  fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
  const mythic = screen
    .getAllByRole("option")
    .find((option) => option.getAttribute("aria-label") === "Mythic");
  if (!mythic) throw new Error("expected a Mythic stop");
  fireEvent.click(mythic);
  expect(screen.getByText("Your climb")).toBeInTheDocument();
  expect(screen.queryByText("Example climb. Pick your own ranks.")).toBeNull();
});
it("keeps an invalid climb on the hero and points to its reason instead of leaving (D1, threejs round 6)", () => {
  const { router } = showWithRouter({
    ...defaultHome,
    catalog,
    heroClimb: climb,
  });
  // Now = Mythic, above the example's Legend goal: an invalid climb.
  const mythic = screen
    .getAllByRole("option")
    .find((option) => option.getAttribute("aria-label") === "Mythic");
  if (!mythic) throw new Error("expected a Mythic stop");
  fireEvent.click(mythic);
  const build = screen.getByRole("link", { name: "Build this climb" });
  expect(build).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(build);
  // It stays on home with the pair kept, and focus is on the reason.
  expect(router.state.location.pathname).toBe("/");
  const reason = document.getElementById(
    build.getAttribute("aria-describedby") ?? "",
  );
  expect(reason).toHaveFocus();
  expect(reason).toHaveTextContent(/above \u2068Mythic/);
});
it("names the game in Arabic and hides selling when seller intake is closed", async () => {
  const resources = await loadResources("ar", ["home"]);
  render(
    <I18nProvider locale="ar" resources={resources}>
      <RouterProvider
        router={createMemoryRouter([
          {
            path: "/",
            element: (
              <HomePage
                loaderData={{
                  ...defaultHome,
                  catalog: {
                    next: "",
                    games: [{ ...mlbb, intake_enabled: false }],
                  },
                }}
              />
            ),
          },
        ])}
      />
    </I18nProvider>,
  );
  const title = screen.getByRole("heading", { level: 1 });
  expect(title).toHaveTextContent(
    "رفع التصنيف والألماس والحسابات في Mobile Legends.",
  );
  expect(title.querySelector("bdi")).toHaveTextContent("Mobile Legends");
  expect(document.querySelector('a[href="/sell/new"]')).toBeNull();
});

it("leaves off services out of the hero", () => {
  const shopOff = {
    ...mlbb,
    capabilities: mlbb.capabilities.map((item) =>
      item.service === "shop" ? { ...item, state: "off" as const } : item,
    ),
  };
  show({ ...defaultHome, catalog: { next: "", games: [shopOff] } });
  const services = screen.getByRole("navigation", {
    name: "Mobile Legends services",
  });
  expect(
    within(services)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual([
    expect.stringContaining("Boosting"),
    expect.stringContaining("Accounts"),
    expect.stringContaining("News"),
  ]);
});

it("writes the hero sentence for each game, never another game's words (card #372)", () => {
  show({
    ...defaultHome,
    catalog: { next: "", games: [game("dota-2", "Dota 2", true)] },
  });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Medal boosts for Dota 2.",
    }),
  ).toBeInTheDocument();
  cleanup();
  // A game without its own sentence gets the neutral one.
  show({
    ...defaultHome,
    catalog: { next: "", games: [game("wow", "WoW", true)] },
  });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Boosts, in-game items and accounts for WoW.",
    }),
  ).toBeInTheDocument();
});

it.each(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"] as const)(
  "keeps Mobile Legends' diamonds out of every other %s headline (card #372)",
  async (locale) => {
    const resources = await loadResources(locale, ["home"]);
    const { page } = Reflect.get(resources, locale).home as {
      page: {
        headlineGame: string;
        headlineGames: string;
        heroSentence: Record<string, string>;
      };
    };
    const { mobileLegends, ...others } = page.heroSentence;
    expect(mobileLegends).toMatch(
      /diamond|الألماس|diamants|ダイヤ|钻石|алмаз/i,
    );
    for (const line of [
      page.headlineGame,
      page.headlineGames,
      ...Object.values(others),
    ]) {
      expect(line).not.toMatch(/diamond|الألماس|diamants|ダイヤ|钻石|алмаз/i);
    }
  },
);

const withStates = (
  g: ReturnType<typeof game>,
  states: Record<string, "off" | "active" | "paused">,
) => ({
  ...g,
  capabilities: g.capabilities.map((item) => ({
    ...item,
    state: states[item.service] ?? item.state,
  })),
});
const keyRow = () =>
  screen.getByRole("navigation", { name: "Games on PLAYORA" });

it("names every game as a key that says its state in words, open games first (card #456, #370)", () => {
  const { container } = show({
    ...defaultHome,
    catalog: {
      next: "",
      games: [
        // Every service paused, the game not paused.
        withStates(game("apex", "Apex", true), {
          boost: "paused",
          shop: "paused",
          accounts: "paused",
          news: "paused",
        }),
        // Paused as a whole.
        { ...game("dota-2", "Dota 2", true), paused: true },
        // News only: not open, never the lead.
        withStates(game("aaa-news", "News Game", false), { news: "active" }),
        // One purchasable service: may lead (slug order after the others).
        withStates(game("lol", "League", false), { shop: "active" }),
        mlbb,
        game("wow", "WoW", false),
      ],
    },
  });
  expect(container.querySelector(".discovery-game-card")).toBeNull();
  // The footnote lines are gone: the keys carry every state (#373).
  expect(container.querySelector(".home-later")).toBeNull();
  // Slug order without the owner order (card #371): League leads.
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "League on PLAYORA.",
  );
  const keys = within(keyRow()).getAllByRole("link");
  expect(keys.map((key) => key.textContent)).toEqual([
    "LeagueShop",
    "Mobile LegendsBoosting, Shop, and Accounts",
    "ApexPaused",
    "Dota 2Paused",
    "News GameNot open yet",
    "WoWNot open yet",
  ]);
  // The lead is the plain root; the others name their game.
  expect(keys[0]).toHaveAttribute("href", "/");
  expect(keys[0]).toHaveAttribute("aria-current", "true");
  expect(keys[1]).toHaveAttribute("href", "/?game=mobile-legends");
  expect(keys[1]).not.toHaveAttribute("aria-current");
  // Names are isolated for RTL.
  expect(keys[1]?.querySelector("bdi")).toHaveTextContent("Mobile Legends");
});

it("keeps open, paused and the selected game, and fills up to eight keys with games not open yet (#373)", () => {
  const later = Array.from({ length: 10 }, (_, index) =>
    game(`z-${String(index)}`, `Later ${String(index)}`, false),
  );
  show({
    ...defaultHome,
    catalog: {
      next: "",
      games: [
        mlbb,
        { ...game("dota-2", "Dota 2", true), paused: true },
        ...later,
      ],
    },
    homeGame: { slug: "z-9", services: [] },
  });
  const names = within(keyRow())
    .getAllByRole("link")
    .map((key) => key.querySelector("bdi")?.textContent ?? key.textContent);
  expect(names).toEqual([
    "Mobile Legends",
    "Dota 2",
    "Later 0",
    "Later 1",
    "Later 2",
    "Later 3",
    "Later 4",
    "Later 9",
    "All games",
  ]);
  expect(
    within(keyRow()).getByRole("link", { name: "All games" }),
  ).toHaveAttribute("href", "/games");
});

it("says why a stage is closed, greys its tool and links to a live service instead (card #456, O2, O3)", () => {
  const testGame = withStates(game("test-game", "Test Game", false), {
    boost: "paused",
    accounts: "active",
  });
  const { container } = show({
    ...defaultHome,
    catalog: { next: "", games: [testGame] },
    homeGame: { slug: "test-game", services: ["accounts"] },
    heroClimb: null,
    toolView: null,
  });
  // The authored sentence claims boosting, so the neutral h1 (O2).
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Test Game on PLAYORA.",
  );
  const state = container.querySelector(".home-state") as HTMLElement;
  expect(state).toHaveTextContent("Paused Boosting is paused for Test Game.");
  // A real disabled fieldset, described by the state line, nothing priced.
  const tool = container.querySelector("fieldset") as HTMLFieldSetElement;
  expect(tool).toBeDisabled();
  expect(tool).toHaveAttribute("aria-describedby", state.id);
  expect(tool.querySelector(".tool-greyed")).not.toBeNull();
  expect(tool).not.toHaveTextContent(/\$|USD/);
  // The live primary sits outside the greyed fieldset.
  const hero = container.querySelector(".home-hero") as HTMLElement;
  const primary = within(hero).getByRole("link", { name: "Browse accounts" });
  expect(tool.contains(primary)).toBe(false);
  cleanup();

  // Paused as a whole, as the API sends it (catalog.Capabilities): every
  // service paused, with its fixed reason, which never shows. Nothing else
  // open: the disabled "Build this boost" inside the fieldset.
  const reason = "Services for this game are temporarily unavailable.";
  const dota = game("dota-2", "Dota 2", true);
  const closed = {
    ...dota,
    paused: true,
    capabilities: dota.capabilities.map((item) => ({
      ...item,
      state: "paused" as const,
      reason,
    })),
  };
  const { container: shut } = show({
    ...defaultHome,
    catalog: { next: "", games: [closed] },
    heroClimb: null,
    toolView: null,
  });
  expect(
    screen.getByRole("button", { name: "Build this boost" }),
  ).toBeDisabled();
  expect(shut.querySelector(".home-state")).toHaveTextContent(
    "Paused Dota 2 is paused on PLAYORA.",
  );
  expect(shut).not.toHaveTextContent(reason);
});

it("shows text-led service rows, each with its picture, and real counts only (R-034)", () => {
  figures.value = { service_floors: { boost: 12, shop: 4, accounts: 30 } };
  const { container } = show();
  const rows = [...container.querySelectorAll(".service-row")];
  expect(rows.map((row) => row.getAttribute("href"))).toEqual([
    "/games/mobile-legends/boosting",
    "/games/mobile-legends/shop",
    "/games/mobile-legends/accounts",
    "/games/mobile-legends/news",
  ]);
  expect(rows[0]).toHaveTextContent("12+ options");
  // Below 10 a count is never shown; News never has one.
  expect(rows[1]).not.toHaveTextContent(/\+ items/);
  expect(rows[2]).toHaveTextContent("30+ accounts");
  // Every row carries its approved picture, decorative and fixed in size.
  expect(
    rows.map((row) =>
      row.querySelector(".service-row-picture img")?.getAttribute("src"),
    ),
  ).toEqual([
    "/artwork/service-cards/boosting-card-240.webp",
    "/artwork/service-cards/shop-card-240.webp",
    "/artwork/service-cards/accounts-card-240.webp",
    "/artwork/service-cards/news-card-240.webp",
  ]);
  const picture = rows[2]?.querySelector(".service-row-picture");
  expect(picture).toHaveAttribute("aria-hidden", "true");
  const image = picture?.querySelector("img");
  expect(image).toHaveAttribute("alt", "");
  expect(image).toHaveAttribute("width", "96");
  expect(image).toHaveAttribute("height", "72");
  expect(picture?.querySelector('source[type="image/avif"]')).toHaveAttribute(
    "srcset",
    "/artwork/service-cards/accounts-card-240.avif 240w, /artwork/service-cards/accounts-card-480.avif 480w",
  );
  // A picture that fails keeps its empty plate, so the rows stay aligned.
  if (!image) throw new Error("Missing Accounts picture");
  fireEvent.error(image);
  expect(rows[2]?.querySelector(".service-row-picture")).toHaveAttribute(
    "data-failed",
  );
  expect(rows[2]?.querySelector("img")).toBeNull();
  expect(rows[2]).toHaveTextContent("30+ accounts");
  // A plain link to every game, at every width.
  expect(
    within(
      screen.getByRole("region", { name: "Mobile Legends services" }),
    ).getByRole("link", { name: "All games" }),
  ).toHaveAttribute("href", "/games");
  figures.value = null;
});
it("says 24/7 only when the site content does (R-036)", () => {
  const { unmount } = show({ ...defaultHome, catalog, support_hours: "" });
  expect(screen.queryByText("Support answers 24/7")).toBeNull();
  unmount();
  show({ ...defaultHome, catalog, support_hours: "24/7" });
  expect(screen.getByText("Support answers 24/7")).toBeInTheDocument();
});
it("keeps FAQs as disclosures", () => {
  show();
  const first = defaultHome.faqs[0];
  if (!first) throw new Error("fixture needs a FAQ");
  const question = screen.getByRole("button", { name: first.question });
  expect(question).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(question);
  expect(
    screen.getByRole("region", { name: first.question }),
  ).toHaveTextContent(first.answer);
});

it("shows reviews only from three published reviews, without a carousel", () => {
  // The selected game's own feed (card #456).
  const review = (id: string) => ({
    id,
    rating: 5,
    body: `Review ${id}`,
    feedback: [],
    response: "",
    policy_content: "",
    purchase_status: "verified_purchase",
    published_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
  });
  data.reviews = [review("a"), review("b")];
  const { unmount } = show();
  expect(screen.queryByRole("heading", { name: "What buyers say" })).toBeNull();
  unmount();
  data.reviews = [review("a"), review("b"), review("c"), review("d")];
  show();
  expect(
    screen.getByRole("heading", { name: "What buyers say" }),
  ).toBeVisible();
  const buyers = screen.getByRole("region", { name: "What buyers say" });
  expect(within(buyers).getAllByRole("article")).toHaveLength(3);
  expect(screen.getAllByText("5 out of 5")).toHaveLength(3);
  expect(screen.queryByRole("button", { name: /next|previous/i })).toBeNull();
  expect(data.paths).toContain("/public/reviews/mobile-legends");
});

it("shows up to four active featured offers with champagne only on the price", async () => {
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
    offer("a", {
      remaining: 3,
      original_minor: "2990",
      ends_at: new Date(Date.now() + 2.5 * day).toISOString(),
    }),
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
  const section = screen.getByRole("region", { name: "Featured offers" });
  const cards = within(section).getAllByRole("article");
  expect(cards).toHaveLength(4);
  const first = cards[0];
  if (!first) throw new Error("expected a card");
  // R-035: no badge, and the note once under the row.
  expect(section.querySelector(".badge")).toBeNull();
  expect(within(section).getAllByText(/Not reserved/)).toHaveLength(1);
  expect(within(first).getByRole("link", { name: "Offer a" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/packages/pack-a",
  );
  expect(first.querySelector(".home-offer-price")).toHaveTextContent(
    "USD 24.90 Original price USD 29.90",
  );
  const meta = first.querySelector(".home-offer-meta");
  expect([...(meta?.children ?? [])].map((item) => item.textContent)).toEqual([
    "3 remaining",
    "Ends in 2 days",
  ]);
  // Only the figures are in Geist Mono: its small subset holds the digits,
  // so home never needs the full ASCII file (DESIGN §15.1 item 4).
  expect(
    [...(meta?.querySelectorAll(".mono") ?? [])].map((el) => el.textContent),
  ).toEqual(["3", "2"]);
  expect(
    within(section).getByRole("link", { name: "All Mobile Legends offers" }),
  ).toHaveAttribute("href", "/games/mobile-legends");
  expect(screen.queryByText("Offer news")).toBeNull();
  expect(screen.queryByText("Offer gone")).toBeNull();
  expect(screen.queryByText("Offer ended")).toBeNull();
});

it("renders featured offers without a loop when the clock moves between renders (CI 46187631458)", () => {
  // A slow runner's clock advances between renders; here it moves every read.
  let tick = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => (tick += 1));
  data.promotions = [
    {
      key: "a",
      title: "Offer a",
      description: "",
      service: "boost",
      target: "package",
      package: "pack-a",
      release_id: "r",
      currency: "USD",
      amount_minor: "2490",
      starts_at: new Date(tick - 86_400_000).toISOString(),
      ends_at: new Date(tick + 2 * 86_400_000).toISOString(),
      priority: 1,
      indicative: false,
    },
  ];
  try {
    show();
    expect(
      screen.getByRole("region", { name: "Featured offers" }),
    ).toBeVisible();
    // A few renders, not hundreds.
    expect(data.paths.length).toBeLessThan(50);
  } finally {
    vi.mocked(Date.now).mockRestore();
  }
});

it("shows no featured section without an active offer", () => {
  data.promotions = [];
  show();
  expect(screen.queryByRole("region", { name: "Featured offers" })).toBeNull();
});

it("stays honest when no game is live", () => {
  show({
    ...defaultHome,
    catalog: { next: "", games: [game("dota-2", "Dota 2", false)] },
  });
  // The only game leads, named, and says it is not open yet.
  expect(
    screen.getByRole("heading", { level: 1, name: "Dota 2 on PLAYORA." }),
  ).toBeInTheDocument();
  expect(document.querySelector(".home-state")).toHaveTextContent(
    /Not open yet/,
  );
  expect(screen.queryByRole("navigation", { name: /services/ })).toBeNull();
  expect(screen.queryByRole("link", { name: "Build this climb" })).toBeNull();
  expect(screen.queryByRole("region", { name: /Sell your/ })).toBeNull();
  expect(data.paths.some((path) => path.includes("/discovery"))).toBe(false);
  cleanup();
  show({ ...defaultHome, catalog: { next: "", games: [] } });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Boosts, in-game items and accounts.",
    }),
  ).toBeInTheDocument();
  expect(screen.getByText(/No games are open yet\./)).toBeInTheDocument();
});

it("keeps the sections in the agreed order (R-020)", () => {
  data.promotions = [];
  const { container } = show({ ...defaultHome, catalog, heroClimb: climb });
  expect(
    [...container.querySelectorAll("main > section")].map((section) =>
      section.getAttribute("aria-labelledby"),
    ),
  ).toEqual([
    "home-title",
    "home-services",
    "home-buying",
    "home-sell",
    "home-questions",
    "home-closing",
  ]);
});
it("names the live game in the sell section, as text only (R-001)", () => {
  show();
  const sell = screen.getByRole("region", {
    name: "Sell your Mobile Legends account",
  });
  expect(
    within(sell).getByRole("link", { name: "Start selling" }),
  ).toHaveAttribute("href", "/sell/new");
  expect(sell.querySelector("img")).toBeNull();
});

// Card #456: switches, focus and announcements.
let setHome: (data: HomeData) => void = () => undefined;
function Harness({ initial }: { initial: HomeData }) {
  const [data, set] = useState(initial);
  useEffect(() => {
    setHome = set;
  }, []);
  return <HomePage loaderData={data} />;
}
function showHarness(initial: HomeData) {
  const router = createMemoryRouter([
    { path: "/", element: <Harness initial={initial} /> },
  ]);
  return render(<RouterProvider router={router} />);
}
const pausedBoost = (g: ReturnType<typeof game>) => ({
  ...g,
  capabilities: g.capabilities.map((item) =>
    item.service === "boost" ? { ...item, state: "paused" as const } : item,
  ),
});
const status = () =>
  document.querySelector(".home-hero [role=status]") as HTMLElement;

it("moves focus from a tool that greys to the state line, and announces once (card #456, §4)", async () => {
  showHarness({ ...defaultHome, catalog, heroClimb: climb });
  const goal = screen.getByRole("radio", { name: "Goal" });
  act(() => {
    goal.focus();
  });
  expect(status()).toHaveTextContent("");
  await act(async () => {
    setHome({
      ...defaultHome,
      catalog: {
        ...catalog,
        games: [pausedBoost(mlbb), ...catalog.games.slice(2)],
      },
      heroClimb: null,
      homeGame: {
        slug: "mobile-legends",
        services: ["shop", "accounts", "news"],
      },
    });
    await new Promise((resolve) => setTimeout(resolve));
  });
  const state = document.querySelector(".home-state") as HTMLElement;
  expect(state).toHaveFocus();
  expect(state).toHaveTextContent("Boosting is paused for Mobile Legends.");
  expect(status()).toHaveTextContent("Mobile Legends: Shop and Accounts");
});

it("announces a switched stage once, never on the first render, in the key's own words (#373)", () => {
  const wildRift = {
    ...game("wild-rift", "Wild Rift", false),
    capabilities: game("wild-rift", "Wild Rift", false).capabilities.map(
      (item) =>
        item.service === "accounts"
          ? { ...item, state: "active" as const }
          : item.service === "boost"
            ? { ...item, state: "paused" as const }
            : item,
    ),
  };
  const games = { next: "", games: [mlbb, wildRift] };
  showHarness({ ...defaultHome, catalog: games, heroClimb: climb });
  expect(status()).toHaveTextContent("");
  act(() => {
    setHome({
      ...defaultHome,
      catalog: games,
      homeGame: { slug: "wild-rift", services: ["accounts"] },
    });
  });
  // The key says "Accounts"; the announcement says the same.
  expect(status()).toHaveTextContent(/^Wild Rift: Accounts$/);
  expect(
    within(
      screen.getByRole("navigation", { name: "Games on PLAYORA" }),
    ).getByRole("link", { name: /Wild Rift/ }),
  ).toHaveAttribute("aria-current", "true");
});

it("marks the pressed key at once and keeps the old stage busy while it loads (card #456)", async () => {
  const wildRift = pausedBoost(game("wild-rift", "Wild Rift", true));
  const content = {
    ...defaultHome,
    catalog: { next: "", games: [mlbb, wildRift] },
    heroClimb: climb,
  };
  function FromLoader() {
    return <HomePage loaderData={useLoaderData<HomeData>()} />;
  }
  const router = createMemoryRouter(
    [
      {
        id: "home",
        path: "/",
        loader: () => new Promise<HomeData>(() => undefined),
        element: <FromLoader />,
      },
    ],
    { hydrationData: { loaderData: { home: content } } },
  );
  render(<RouterProvider router={router} />);
  const keys = screen.getByRole("navigation", { name: "Games on PLAYORA" });
  await act(async () => {
    fireEvent.click(within(keys).getByRole("link", { name: /Wild Rift/ }));
    await Promise.resolve();
  });
  expect(within(keys).getByRole("link", { name: /Wild Rift/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  expect(document.querySelector(".home-stage")).toHaveAttribute(
    "aria-busy",
    "true",
  );
  // The old stage stays until the new one renders.
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Mobile Legends",
  );
});

it("links an open game without its own tool to its boosting page, never a greyed tool (card #456)", () => {
  const { container } = show({
    ...defaultHome,
    catalog: { next: "", games: [game("dota-2", "Dota 2", true)] },
  });
  expect(container.querySelector("[data-greyed]")).toBeNull();
  const hero = container.querySelector(".home-hero") as HTMLElement;
  expect(
    within(hero).getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/dota-2/boosting");
});

it("greys a published tool with its real names and no amount (card #456, O3)", () => {
  const release = {
    id: "release-1",
    slug: "mobile-legends",
    configuration: configurationSchema.parse(prepared.configuration),
  } as Release;
  // A game without a greyed form of its own: the shared frame.
  const view = { ...toolViewFor(release), slug: "test-game" };
  const { container } = show({
    ...defaultHome,
    catalog: {
      next: "",
      games: [pausedBoost(game("test-game", "Test Game", true))],
    },
    heroClimb: null,
    toolView: view,
  });
  const tool = container.querySelector("fieldset") as HTMLElement;
  expect(tool).toBeDisabled();
  expect(tool).toHaveTextContent(view.services[0]?.name ?? "missing");
  expect(container.querySelector(".home-hero")).not.toHaveTextContent(
    /USD|\$|€|\d+\.\d{2}/,
  );
});

const mlbbView = () =>
  toolViewFor({
    id: "release-1",
    slug: "mobile-legends",
    configuration: configurationSchema.parse(prepared.configuration),
  } as Release);

it("greys the climb with the real ten ranks, no pair, no example and no price; the open shop takes the actions' place (card #460)", () => {
  const { container } = show({
    ...defaultHome,
    catalog: { next: "", games: [pausedBoost(mlbb)] },
    heroClimb: null,
    toolView: mlbbView(),
  });
  const climbBox = container.querySelector(".home-climb") as HTMLElement;
  const fieldset = climbBox.querySelector("fieldset") as HTMLFieldSetElement;
  expect(fieldset).toBeDisabled();
  expect(fieldset).toHaveAttribute(
    "aria-describedby",
    container.querySelector(".home-state")?.id,
  );
  // One greyed region, the ladder, on a real box; never on .home-climb.
  const regions = [...climbBox.querySelectorAll("[data-greyed]")];
  expect(regions.map((region) => region.className)).toEqual([
    "tool-greyed home-climb-ladder",
  ]);
  expect(climbBox).not.toHaveClass("tool-greyed");
  const stops = within(fieldset).getAllByRole("option");
  expect(stops.map((stop) => stop.getAttribute("aria-label"))).toEqual([
    "Warrior",
    "Elite",
    "Master",
    "Grandmaster",
    "Epic",
    "Legend",
    "Mythic",
    "Mythical Honor",
    "Mythical Glory",
    "Mythical Immortal",
  ]);
  for (const stop of stops) {
    expect(stop).toHaveAttribute("aria-disabled", "true");
    expect(stop).not.toHaveAttribute("aria-selected", "true");
  }
  // The plate keeps its picture, with no pair, stroke or coin on it.
  // One picture: the tool's plate, never the page's aperture as well.
  expect(container.querySelectorAll(".home-pair, .home-aperture")).toHaveLength(
    1,
  );
  const pair = climbBox.querySelector(".home-pair") as HTMLElement;
  expect(pair).toHaveAttribute("data-bare");
  expect(pair.querySelector(".home-pair-end, .home-pair-stroke")).toBeNull();
  expect(pair.closest("[data-greyed]")).toBeNull();
  const hero = container.querySelector(".home-hero") as HTMLElement;
  expect(hero.querySelector(".home-climb-label")).toBeNull();
  expect(hero).not.toHaveTextContent(/Example|Your climb|Browse packages/);
  expect(hero).not.toHaveTextContent(/USD|\$|€|\d+\.\d{2}/);
  // The open shop's link takes the actions' place, live and outside.
  const shop = within(climbBox).getByRole("link", { name: "Open the shop" });
  expect(shop).toHaveAttribute("href", "/games/mobile-legends/shop");
  expect(shop.closest("fieldset, [data-greyed]")).toBeNull();
  expect(fieldset.querySelector(".home-hero-actions")).toBeNull();
  expect(within(fieldset).queryByText("Build this climb")).toBeNull();
});

it("greys the climb's actions as a second region, a disabled Build this climb, when nothing else is open (card #460)", () => {
  const closed = {
    ...mlbb,
    capabilities: mlbb.capabilities.map((item) => ({
      ...item,
      state: item.service === "boost" ? ("paused" as const) : ("off" as const),
    })),
  };
  const { container } = show({
    ...defaultHome,
    catalog: { next: "", games: [closed] },
    heroClimb: null,
    toolView: mlbbView(),
  });
  const regions = [...container.querySelectorAll(".home-climb [data-greyed]")];
  expect(regions.map((region) => region.className)).toEqual([
    "tool-greyed home-climb-ladder",
    "tool-greyed home-hero-actions",
  ]);
  expect(container.querySelectorAll(".home-pair, .home-aperture")).toHaveLength(
    1,
  );
  const build = screen.getByRole("button", { name: "Build this climb" });
  expect(build).toBeDisabled();
  expect(build.closest("[data-greyed]")).toBe(regions[1]);
  expect(
    screen.queryByRole("link", { name: /Build this climb|Open/ }),
  ).toBeNull();
});

it("keeps the greyed plate still, and serves its ladder already disabled (card #460)", () => {
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 0;
  });
  const content = {
    ...defaultHome,
    catalog: { next: "", games: [pausedBoost(mlbb)] },
    heroClimb: null,
    toolView: mlbbView(),
  };
  // The first HTML, before hydration: no stop takes focus.
  const html = document.createElement("div");
  html.innerHTML = renderToString(
    <RouterProvider
      router={createMemoryRouter([
        { path: "/", element: <HomePage loaderData={content} /> },
      ])}
    />,
  );
  const served = html.querySelector(".home-climb-ladder .rank-ladder");
  expect(served).toHaveAttribute("data-disabled");
  expect(html.querySelector('.home-climb-ladder [tabindex="0"]')).toBeNull();
  // A greyed tool never moves: a mouse over the plate does not lean it.
  const { container } = show(content);
  const pair = container.querySelector(".home-pair") as HTMLElement;
  pair.getBoundingClientRect = () => new DOMRect(100, 100, 200, 200);
  const event = new MouseEvent("pointermove", {
    bubbles: true,
    clientX: 250,
    clientY: 150,
  });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  container.querySelector(".home-hero")?.dispatchEvent(event);
  expect(pair.style.getPropertyValue("--px")).toBe("");
  expect(pair.dataset.float).toBeUndefined();
});

it("redraws the climb stroke on a chosen rank over --dur-value, and not with reduced motion (card #460)", () => {
  const animate = vi.fn();
  vi.stubGlobal("requestAnimationFrame", () => 0);
  Object.defineProperty(SVGElement.prototype, "animate", {
    value: animate,
    configurable: true,
  });
  const choose = (name: string) => {
    fireEvent.click(screen.getByRole("radio", { name: "Goal" }));
    const stop = screen
      .getAllByRole("option")
      .find((option) => option.getAttribute("aria-label") === name);
    if (!stop) throw new Error(`expected a ${name} stop`);
    fireEvent.click(stop);
  };
  try {
    const { container, unmount } = show({
      ...defaultHome,
      catalog,
      heroClimb: climb,
    });
    const pair = container.querySelector(".home-pair") as HTMLElement;
    // As the built CSS serves the token: in seconds.
    pair.style.setProperty("--dur-value", ".32s");
    pair.style.setProperty("--ease-out", "cubic-bezier(0.16, 1, 0.3, 1)");
    // The first paint draws the stroke still.
    expect(animate).not.toHaveBeenCalled();
    choose("Mythic");
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.contexts[0]).toBe(
      pair.querySelector(".home-pair-stroke g"),
    );
    expect(animate).toHaveBeenCalledWith(
      { scale: [0, 1], transformOrigin: ["112px 368px", "112px 368px"] },
      { duration: 320, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
    unmount();
    animate.mockClear();
    setMotionSetting("reduce");
    show({ ...defaultHome, catalog, heroClimb: climb });
    choose("Mythic");
    expect(animate).not.toHaveBeenCalled();
  } finally {
    setMotionSetting("device");
    delete (SVGElement.prototype as { animate?: unknown }).animate;
  }
});

it("leaves offers of a service that is not active out of featured (card #456, 2c)", async () => {
  const offer = (key: string, extra: Record<string, unknown>) => ({
    key,
    title: `Offer ${key}`,
    description: "",
    release_id: "r",
    currency: "USD",
    amount_minor: "2490",
    starts_at: new Date(Date.now() - 86_400_000).toISOString(),
    priority: 1,
    indicative: false,
    ...extra,
  });
  data.promotions = [
    offer("boost", { service: "boost", target: "package", package: "pack" }),
    offer("item", { service: "shop", target: "shop", product_id: "p1" }),
  ];
  const shopOff = {
    ...mlbb,
    capabilities: mlbb.capabilities.map((item) =>
      item.service === "shop" ? { ...item, state: "off" as const } : item,
    ),
  };
  await act(async () => {
    show({ ...defaultHome, catalog: { next: "", games: [shopOff] } });
    await Promise.resolve();
  });
  const section = screen.getByRole("region", { name: "Featured offers" });
  expect(section).toHaveTextContent("Offer boost");
  expect(section).not.toHaveTextContent("Offer item");
});

it("centres a key reached by keyboard, never one a mouse press focuses (card #456, impeccable r2, engineer)", () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  try {
    show();
    const keys = screen.getByRole("navigation", { name: "Games on PLAYORA" });
    // jsdom never matches :focus-visible, as a mouse press would not.
    act(() => {
      within(keys)
        .getByRole("link", { name: /Dota 2/ })
        .focus();
    });
    expect(scroll).not.toHaveBeenCalled();
    const key = within(keys).getByRole("link", { name: /WoW/ });
    vi.spyOn(key, "matches").mockImplementation(
      (selector) => selector === ":focus-visible",
    );
    act(() => {
      key.focus();
    });
    expect(scroll).toHaveBeenCalledWith({ inline: "center", block: "nearest" });
  } finally {
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  }
});

// Card #384: real prices, the promises and the closing band below the hero.
const priced = (): PricedItems => {
  const configuration = configurationSchema.parse(prepared.configuration);
  const pack = configuration.packages.find(
    (item) => item.key === "epic_to_legend",
  );
  if (!pack) throw new Error("Missing package fixture");
  const item = supplierProduct("id");
  item.id = "diamonds-86";
  item.game_slug = "mobile-legends";
  item.definition.title = "86 Diamonds · Global";
  return {
    packages: [{ pack, prices: {}, route: { from: "Epic", to: "Legend" } }],
    shop: [item],
  };
};

it("shows the game's real catalog prices when nothing is curated (card #384)", () => {
  data.promotions = [];
  data.reviews = [];
  show({ ...defaultHome, catalog, heroClimb: climb, priced: priced() });
  const band = screen.getByRole("region", { name: "Mobile Legends prices" });
  expect(
    within(band).getByRole("link", { name: "Epic to Legend" }),
  ).toHaveAttribute("href", "/games/mobile-legends/packages/epic_to_legend");
  expect(
    within(band).getByRole("link", { name: "86 Diamonds · Global" }),
  ).toHaveAttribute("href", "/games/mobile-legends/shop/diamonds-86");
  // The exact published prices, as the boosting list and shop show them.
  expect(within(band).getByText("USD 18.00").tagName).toBe("STRONG");
  expect(within(band).getByText("USD 5.75").tagName).toBe("STRONG");
  expect(band.querySelector(".plate-ranks-label")).toHaveTextContent(
    "Epic → Legend",
  );
  expect(screen.queryByRole("region", { name: "Featured offers" })).toBeNull();
  // In the agreed place: after How buying works, before selling.
  expect(
    [...document.querySelectorAll("main > section")].map((section) =>
      section.getAttribute("aria-labelledby"),
    ),
  ).toEqual([
    "home-title",
    "home-services",
    "home-buying",
    "home-prices",
    "home-sell",
    "home-questions",
    "home-closing",
  ]);
});

it("shows curated offers in place of the catalog band", () => {
  data.promotions = [
    {
      key: "weekly",
      title: "Weekly Diamond Pass",
      description: "",
      service: "shop",
      target: "shop",
      product_id: "weekly",
      release_id: "r",
      currency: "USD",
      amount_minor: "199",
      starts_at: "2026-01-01T00:00:00Z",
      priority: 1,
      indicative: false,
    },
  ];
  show({ ...defaultHome, catalog, priced: priced() });
  expect(
    screen.getByRole("region", { name: "Featured offers" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("region", { name: "Mobile Legends prices" }),
  ).toBeNull();
});

it("leaves the band out, with no placeholder, when the catalog has nothing to show", () => {
  data.promotions = [];
  const { container } = show({ ...defaultHome, catalog, priced: null });
  expect(
    screen.queryByRole("region", { name: "Mobile Legends prices" }),
  ).toBeNull();
  expect(container.querySelector(".home-offer-grid")).toBeNull();
  expect(container).not.toHaveTextContent(/USD \d/);
});

it("states the three published promises once, each linked to its terms clause", () => {
  show();
  const promises = screen.getByRole("list", { name: "Our promises" });
  expect(
    within(promises)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Full refund", "/policies/refunds#policy-refunds-clause-0"],
    ["Account damage", "/policies/refunds#policy-refunds-clause-12"],
    ["Disputes and appeals", "/policies/complaints#policy-complaints-clause-7"],
  ]);
  expect(screen.getAllByRole("list", { name: "Our promises" })).toHaveLength(1);
});

it("ends with a band that hands the visitor to the rank picker or the shop", () => {
  show({ ...defaultHome, catalog, heroClimb: climb });
  const closing = screen.getByRole("region", {
    name: "Start with Mobile Legends",
  });
  expect(
    within(closing)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Browse boosts", "/games/mobile-legends/boosting"],
    ["Open the shop", "/games/mobile-legends/shop"],
  ]);
  cleanup();
  // A closed game hands the visitor to the games directory.
  show({
    ...defaultHome,
    catalog: { next: "", games: [game("dota-2", "Dota 2", false)] },
  });
  const other = screen.getByRole("region", { name: "More games on PLAYORA" });
  expect(within(other).getByRole("link")).toHaveAttribute("href", "/games");
});

const wowGame = (states: Record<string, "active" | "paused" | "off">) => {
  const listed = game("world-of-warcraft", "World of Warcraft", true);
  return {
    ...listed,
    capabilities: listed.capabilities.map((item) => ({
      ...item,
      state: states[item.service] ?? ("off" as const),
    })),
  };
};
const wowView = () =>
  toolViewFor({
    id: "release-wow",
    slug: "world-of-warcraft",
    configuration: configurationSchema.parse(wowPrepared.configuration),
  } as Release);
const wowHome = (
  states: Record<string, "active" | "paused" | "off">,
  view = wowView(),
): HomeData => ({
  ...defaultHome,
  catalog: { next: "", games: [wowGame(states)] },
  heroClimb: null,
  toolView: view,
});

it("offers World of Warcraft's activities as native radio cards, each with its first description sentence and no price (card #465)", () => {
  const { container } = show(wowHome({ boost: "active" }));
  const board = container.querySelector(".wow-tool") as HTMLElement;
  const cards = within(board).getByRole("group", {
    name: "What do you want to run?",
  });
  const radios = within(cards).getAllByRole("radio");
  expect(radios.map((radio) => radio.closest("label")?.textContent)).toEqual([
    expect.stringMatching(/^Mythic\+ dungeons/),
    expect.stringMatching(/^Raids/),
    expect.stringMatching(/^Character leveling/),
    expect.stringMatching(/^Rated PvP: arena and battlegrounds/),
  ]);
  expect(radios[0]).toBeChecked();
  expect(board.querySelector("[role=tablist], [role=tab]")).toBeNull();
  for (const line of board.querySelectorAll(".wow-card-line"))
    expect(line.textContent).toMatch(/^[^.!?]*[.!?]$/);
  expect(container.querySelector(".home-hero")).not.toHaveTextContent(
    /USD|\$|€|\d+\.\d{2}|Staff quote/,
  );
  expect(
    within(board).getByRole("link", { name: "Build this boost" }),
  ).toHaveAttribute("href", "/games/world-of-warcraft/boosting/mythic_plus");
});

it("swaps the panel to the chosen activity and leaves rating and level ranges out (card #465)", () => {
  const { container } = show(wowHome({ boost: "active" }));
  const board = container.querySelector(".wow-tool") as HTMLElement;
  expect(within(board).getByText("Keystone level")).toBeInTheDocument();
  fireEvent.click(within(board).getByRole("radio", { name: /^Raids/ }));
  expect(within(board).getByRole("radio", { name: /^Raids/ })).toBeChecked();
  expect(within(board).queryByText("Keystone level")).toBeNull();
  expect(within(board).getByText("Difficulty")).toBeInTheDocument();
  fireEvent.click(
    within(board).getByRole("radio", { name: /^Character leveling/ }),
  );
  expect(board.querySelector(".wow-fields")).not.toHaveTextContent(
    /Current level|Target level/,
  );
  fireEvent.click(within(board).getByRole("radio", { name: /^Rated PvP/ }));
  expect(board.querySelector(".wow-fields")).not.toHaveTextContent(/rating/i);
  expect(within(board).getByText("Bracket")).toBeInTheDocument();
});

it("hands the chosen activity and its answers to the configurator (card #465)", () => {
  const { router } = showWithRouter(wowHome({ boost: "active" }));
  fireEvent.click(screen.getByRole("radio", { name: /^Raids/ }));
  fireEvent.change(screen.getByLabelText("Difficulty"), {
    target: { value: "heroic" },
  });
  expect(document.querySelector(".wow-recap")).toHaveTextContent(
    "Your boost Raids · Difficulty: Heroic",
  );
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(router.state.location.pathname).toBe(
    "/games/world-of-warcraft/boosting/raids",
  );
  expect(router.state.location.state).toEqual({
    climbChoice: {
      service: "raids",
      answers: { difficulty: "heroic" },
      example: false,
    },
  });
});

it("greys World of Warcraft's board as two real regions with real names, and the open news link takes the actions' place (card #465)", () => {
  const { container } = show(wowHome({ boost: "paused", news: "active" }));
  const board = container.querySelector(".wow-tool") as HTMLElement;
  const fieldset = board.querySelector(".tool-fieldset") as HTMLElement;
  expect(fieldset).toBeDisabled();
  expect(fieldset).toHaveAttribute(
    "aria-describedby",
    container.querySelector(".home-state")?.id,
  );
  const regions = [...board.querySelectorAll("[data-greyed]")];
  expect(regions.map((region) => region.className)).toEqual([
    "tool-greyed wow-cards",
    "tool-greyed wow-panel",
  ]);
  expect(within(regions[0] as HTMLElement).getAllByRole("radio")).toHaveLength(
    4,
  );
  for (const radio of within(fieldset).getAllByRole("radio"))
    expect(radio).not.toBeChecked();
  // A number field greys as a box with "—", a choice as a select with "—".
  expect(
    within(regions[1] as HTMLElement).getByLabelText("Keystone level"),
  ).toHaveValue("—");
  expect(
    within(regions[1] as HTMLElement).getByLabelText("Region"),
  ).toHaveTextContent("—");
  expect(regions[1]).not.toHaveTextContent(/Your boost|Build this boost/);
  const news = within(board).getByRole("link", { name: "Read the news" });
  expect(news.closest("fieldset, [data-greyed]")).toBeNull();
  expect(news.closest(".wow-live")).not.toBeNull();
  expect(container.querySelector(".home-aperture")).not.toBeNull();
  expect(container.querySelector(".home-hero")).not.toHaveTextContent(
    /USD|\$|€|\d+\.\d{2}/,
  );
});

it("greys a board with nothing published as one dash card, dashed recap and a disabled Build this boost (card #465)", () => {
  const view = { ...wowView(), services: [] };
  const { container } = show(wowHome({ boost: "paused" }, view));
  const regions = [...container.querySelectorAll(".wow-tool [data-greyed]")];
  expect(regions.map((region) => region.className)).toEqual([
    "tool-greyed wow-cards",
    "tool-greyed wow-panel",
  ]);
  const cards = within(regions[0] as HTMLElement).getAllByRole("radio");
  expect(cards).toHaveLength(1);
  expect(cards[0]?.closest("label")).toHaveTextContent("—");
  // No empty description line under the dash (UX r5).
  expect(
    cards[0]?.closest("label")?.querySelector(".wow-card-line"),
  ).toBeNull();
  expect(regions[1]).toHaveTextContent("Your boost —");
  const build = screen.getByRole("button", { name: "Build this boost" });
  expect(build).toBeDisabled();
  expect(build.closest("[data-greyed]")).toBe(regions[1]);
  expect(screen.queryByRole("link", { name: "Build this boost" })).toBeNull();
});

it("offers the climb's one service when the loader sends the climb instead of the view, until #461 (card #465)", () => {
  const { container } = show({
    ...wowHome({ boost: "active" }),
    toolView: null,
    heroClimb: { ...climb, slug: "world-of-warcraft" },
  });
  const board = container.querySelector(".wow-tool") as HTMLElement;
  const radios = within(board).getAllByRole("radio");
  expect(radios).toHaveLength(1);
  expect(radios[0]).toBeChecked();
  expect(radios[0]?.closest("label")).toHaveTextContent(climb.service.name);
  expect(
    within(board).getByRole("link", { name: "Build this boost" }),
  ).toBeInTheDocument();
  expect(container.querySelector(".home-hero")).not.toHaveTextContent(
    /USD|\$|€|\d+\.\d{2}/,
  );
});

it("hands off only values the configurator accepts, and never recaps a bad number (card #465, engineer r1)", () => {
  const { router } = showWithRouter(wowHome({ boost: "active" }));
  fireEvent.change(screen.getByLabelText("Keystone level"), {
    target: { value: "99" },
  });
  fireEvent.change(screen.getByLabelText("Region"), {
    target: { value: "europe" },
  });
  const recap = document.querySelector(".wow-recap") as HTMLElement;
  expect(recap).toHaveTextContent(
    "Your boost Mythic+ dungeons · Region: Europe",
  );
  expect(recap).not.toHaveTextContent(/NaN|99/);
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(router.state.location.state).toEqual({
    climbChoice: {
      service: "mythic_plus",
      answers: { region: "europe" },
      example: false,
    },
  });
});

it("drops answers a condition hides, so a chained field never stays behind (card #465, engineer r1)", () => {
  const view = wowView();
  const when = (field: string, value: string) => ({
    op: "eq",
    field,
    values: [value],
    children: [],
  });
  view.services = view.services.map((service) =>
    service.key === "raids"
      ? {
          ...service,
          fields: service.fields.map((field) =>
            field.key === "difficulty"
              ? { ...field, visible_when: when("raid", "current_raid") }
              : field.key === "play_mode"
                ? { ...field, visible_when: when("difficulty", "heroic") }
                : field,
          ),
        }
      : service,
  );
  const { router } = showWithRouter(wowHome({ boost: "active" }, view));
  fireEvent.click(screen.getByRole("radio", { name: /^Raids/ }));
  fireEvent.change(screen.getByLabelText("Raid"), {
    target: { value: "current_raid" },
  });
  fireEvent.change(screen.getByLabelText("Difficulty"), {
    target: { value: "heroic" },
  });
  fireEvent.change(screen.getByLabelText("Play mode"), {
    target: { value: "piloted" },
  });
  fireEvent.change(screen.getByLabelText("Raid"), {
    target: { value: "previous_raid" },
  });
  expect(screen.queryByLabelText("Difficulty")).toBeNull();
  expect(screen.queryByLabelText("Play mode")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(router.state.location.state).toEqual({
    climbChoice: {
      service: "raids",
      answers: { raid: "previous_raid" },
      example: false,
    },
  });
});

it("shows a field's catalog default from the start and hands it off (card #465, engineer r2)", () => {
  const view = wowView();
  view.services = view.services.map((service) => ({
    ...service,
    fields: service.fields.map((field) =>
      field.key === "region" ? { ...field, default: "europe" } : field,
    ),
  }));
  const { router } = showWithRouter(wowHome({ boost: "active" }, view));
  expect(screen.getByLabelText("Region")).toHaveValue("europe");
  fireEvent.click(screen.getByRole("link", { name: "Build this boost" }));
  expect(router.state.location.state).toEqual({
    climbChoice: {
      service: "mythic_plus",
      answers: { region: "europe" },
      example: false,
    },
  });
});

it("keeps the check's line on a card without a description, so choosing it adds no line (card #465, impeccable r2)", () => {
  const view = wowView();
  view.services = view.services.map((service) => ({
    ...service,
    description: "",
  }));
  const { container } = show(wowHome({ boost: "active" }, view));
  const cards = [...container.querySelectorAll(".wow-cards .choice-card")];
  for (const card of cards)
    expect(card.querySelector(".wow-card-line")).not.toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Raids" }));
  for (const card of container.querySelectorAll(".wow-cards .choice-card"))
    expect(card.querySelector(".wow-card-line")).not.toBeNull();
  expect(screen.getByRole("radio", { name: "Raids" })).not.toHaveAttribute(
    "aria-describedby",
  );
});

it("leaves a field the shared renderer does not draw out of the live and the greyed panel (card #465, engineer r3)", () => {
  const view = wowView();
  view.services = view.services.map((service) => ({
    ...service,
    fields: [
      ...service.fields,
      {
        ...emptyField("notes"),
        label: "Notes",
        type: "short_text",
        stage: "estimate",
      } satisfies Field,
    ],
  }));
  const live = show(wowHome({ boost: "active" }, view));
  expect(live.container.querySelector(".wow-panel")).not.toHaveTextContent(
    "Notes",
  );
  live.unmount();
  const greyed = show(wowHome({ boost: "paused" }, view));
  expect(greyed.container.querySelector(".wow-panel")).not.toHaveTextContent(
    "Notes",
  );
});
