import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { defaultHome } from "../site/content";
import {
  configurationSchema,
  type Listing,
  type Release,
} from "../catalog/model";
import * as api from "../identity/api";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { heroClimbFor, type HeroClimb } from "./hero-climb";
import { HomePage, type HomeData } from "./page";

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

function show(content: HomeData = { ...defaultHome, catalog }) {
  return render(
    <MemoryRouter>
      <HomePage loaderData={content} />
    </MemoryRouter>,
  );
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
  expect(reason).toHaveTextContent(/above Mythic/);
});
it("names the game in Arabic and hides selling when seller intake is closed", async () => {
  const resources = await loadResources("ar", ["home"]);
  render(
    <I18nProvider locale="ar" resources={resources}>
      <MemoryRouter>
        <HomePage
          loaderData={{
            ...defaultHome,
            catalog: { next: "", games: [{ ...mlbb, intake_enabled: false }] },
          }}
        />
      </MemoryRouter>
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
      name: "MMR boosts and accounts for Dota 2.",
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

it("collapses games still to come into one line, never full cards (D9)", () => {
  const { container } = show();
  expect(container.querySelector(".discovery-game-card")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Dota 2" })).toBeNull();
  // The state word is its own span; the names follow it (card #372).
  const later = screen.getByText("Not open yet:").closest("p") as HTMLElement;
  expect(later).toHaveTextContent(/^Not open yet: Dota 2, WoW\.$/);
  // Card #370: the link to all games is its own line under the names.
  expect(
    within(later.parentElement as HTMLElement).getByRole("link", {
      name: "See all games",
    }),
  ).toHaveAttribute("href", "/games");
});

it("keeps paused games on their own muted line, never as not open, and never leading (card #370)", () => {
  const state = (
    g: ReturnType<typeof game>,
    states: Record<string, "off" | "active" | "paused">,
  ) => ({
    ...g,
    capabilities: g.capabilities.map((item) => ({
      ...item,
      state: states[item.service] ?? item.state,
    })),
  });
  const { container } = show({
    ...defaultHome,
    catalog: {
      next: "",
      games: [
        // Every service paused, the game not paused.
        state(game("apex", "Apex", true), {
          boost: "paused",
          shop: "paused",
          accounts: "paused",
          news: "paused",
        }),
        // Paused as a whole.
        { ...game("dota-2", "Dota 2", true), paused: true },
        // News only: not open, never the lead.
        state(game("aaa-news", "News Game", false), { news: "active" }),
        // One purchasable service: may lead (slug order after the others).
        state(game("lol", "League", false), { shop: "active" }),
        mlbb,
        game("wow", "WoW", false),
      ],
    },
  });
  // Slug order without the owner order (card #371): League leads.
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "for League.",
  );
  const lines = [...container.querySelectorAll(".home-later p")];
  expect(lines.map((line) => line.textContent)).toEqual([
    "Not open yet: News Game, WoW.",
    "Paused: Apex, Dota 2.",
    "See all games",
  ]);
  // The state word is its own span; the names are isolated for RTL.
  expect(screen.getByText("Paused:").tagName).toBe("SPAN");
  expect(container.querySelector(".home-later")).not.toHaveTextContent(
    /Not open yet:[^.]*(Apex|Dota)/,
  );
  // The paused line carries no link.
  expect(within(lines[1] as HTMLElement).queryByRole("link")).toBeNull();
});

it("shows the paused line alone when no game is not open (card #370)", () => {
  const { container } = show({
    ...defaultHome,
    catalog: {
      next: "",
      games: [mlbb, { ...game("dota-2", "Dota 2", true), paused: true }],
    },
  });
  expect(
    [...container.querySelectorAll(".home-later p")].map(
      (line) => line.textContent,
    ),
  ).toEqual(["Paused: Dota 2.", "See all games"]);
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
  const review = (id: string) => ({
    slug: "mobile-legends",
    game: "Mobile Legends",
    review: {
      id,
      rating: 5,
      body: `Review ${id}`,
      feedback: [],
      response: "",
      policy_content: "",
      purchase_status: "verified_purchase",
      published_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    },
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
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Boosts, in-game items and accounts.",
    }),
  ).toBeInTheDocument();
  expect(screen.getByText(/No games are open yet\./)).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: /services/ })).toBeNull();
  expect(screen.queryByRole("link", { name: "Build this climb" })).toBeNull();
  expect(screen.queryByRole("region", { name: /Sell your/ })).toBeNull();
  expect(data.paths.some((path) => path.includes("/discovery"))).toBe(false);
  expect(document.querySelector(".home-later")).toHaveTextContent(
    "Not open yet: Dota 2.",
  );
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
