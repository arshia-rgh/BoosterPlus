import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { defaultHome } from "../site/content";
import type { Listing } from "../catalog/model";
import { HomePage } from "./page";

vi.mock("../catalog/use-catalog-figures", () => ({
  useCatalogFigures: () => ({}),
}));
vi.mock("../catalog/live-figures", async (original) => ({
  ...(await original<typeof import("../catalog/live-figures")>()),
  useLiveFigures: () => null,
}));
const data = vi.hoisted(() => ({
  reviews: [] as unknown[],
  promotions: null as unknown[] | null,
  paths: [] as string[],
}));
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => {
    data.paths.push(path);
    return {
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

function show(content = { ...defaultHome, catalog }) {
  return render(
    <MemoryRouter>
      <HomePage loaderData={content} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  data.reviews = [];
  data.promotions = null;
  data.paths = [];
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("names the live game and keeps its services one tap away (04 §2.2)", () => {
  show();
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
    within(services).getByText("Accounts reviewed by our team, or sell yours."),
  ).toBeVisible();
  expect(
    within(services)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual([
    "/games/mobile-legends/boosting",
    "/games/mobile-legends/shop",
    "/games/mobile-legends/accounts",
    "/games/mobile-legends/news",
  ]);
  const choose = screen.getByRole("link", { name: "Choose a service" });
  expect(choose).toHaveAttribute("href", "#home-services");
  expect(choose).toHaveAttribute("data-variant", "primary");
  // One copy beside "Choose a service" (≥ 768), one under the tiles (phones);
  // CSS shows exactly one of them.
  for (const link of screen.getAllByRole("link", {
    name: "Sell your account",
  })) {
    expect(link).toHaveAttribute("href", "/sell/new");
    expect(link).toHaveAttribute("data-variant", "secondary");
  }
  expect(screen.queryByRole("link", { name: "Choose your game" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Choose your game" })).toBeNull();
});

it("names the game in Arabic and shows only buying when seller intake is closed", async () => {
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
  expect(screen.getByText("حسابات راجعها فريقنا.")).toBeVisible();
  expect(document.querySelector('a[href="/sell/new"]')).toBeNull();
});

it("moves focus to the services from Choose a service", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true })),
  );
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  show();
  fireEvent.click(screen.getByRole("link", { name: "Choose a service" }));
  expect(
    screen.getByRole("navigation", { name: "Mobile Legends services" }),
  ).toHaveFocus();
  expect(scroll).toHaveBeenCalledWith({ behavior: "instant", block: "start" });
});

it("leaves off services out of the hero", () => {
  const shopOff = {
    ...mlbb,
    capabilities: mlbb.capabilities.map((item) =>
      item.service === "shop" ? { ...item, state: "off" as const } : item,
    ),
  };
  show({ ...defaultHome, catalog: { next: "", games: [shopOff] } });
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Services for Mobile Legends",
  );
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

it("keeps another live game's headline and shop description specific to its own catalog", () => {
  show({
    ...defaultHome,
    catalog: { next: "", games: [game("dota-2", "Dota 2", true), mlbb] },
  });
  const heading = screen.getByRole("heading", {
    level: 1,
    name: "Services for Dota 2",
  });
  expect(heading.querySelector("bdi")).toHaveTextContent("Dota 2");
  const services = screen.getByRole("navigation", { name: "Dota 2 services" });
  expect(
    within(services).getByText("Browse items for this game."),
  ).toBeVisible();
  expect(within(services).queryByText(/diamonds/i)).toBeNull();
});

it("collapses games still to come into one line, never full cards (D9)", () => {
  const { container } = show();
  expect(container.querySelector(".discovery-game-card")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Dota 2" })).toBeNull();
  const later = screen.getByText(/More games coming: Dota 2, WoW\./);
  expect(
    within(later).getByRole("link", { name: "See all games" }),
  ).toHaveAttribute("href", "/games");
});

it("shows the first live game's art and the others as thumbnails", () => {
  const { container } = show({
    ...defaultHome,
    catalog: {
      next: "",
      games: [mlbb, game("dota-2", "Dota 2", true)],
    },
  });
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Rank boosts, diamonds and accounts for Mobile Legends.",
    }),
  ).toBeInTheDocument();
  expect(container.querySelector(".home-hero-art img")).toHaveAttribute(
    "src",
    "/catalog-assets/game-mlbb-1536.jpg",
  );
  // Phones get the 640 px rendition; modern formats come first (§11.3).
  expect(
    [...container.querySelectorAll(".home-hero-art source")].map((source) => [
      source.getAttribute("media"),
      source.getAttribute("srcset"),
    ]),
  ).toEqual([
    ["(max-width: 767px)", "/catalog-assets/game-mlbb-640.avif"],
    ["(max-width: 767px)", "/catalog-assets/game-mlbb-640.webp"],
    ["(max-width: 767px)", "/catalog-assets/game-mlbb-640.jpg"],
    [null, "/catalog-assets/game-mlbb-1536.avif"],
    [null, "/catalog-assets/game-mlbb-1536.webp"],
  ]);
  const more = screen.getByRole("list", { name: "More live games" });
  expect(within(more).getByRole("link", { name: "Dota 2" })).toHaveAttribute(
    "href",
    "/games/dota-2",
  );
  expect(more.querySelector(".aperture[data-size='thumb']")).not.toBeNull();
  expect(screen.queryByText(/More games coming/)).toBeNull();
});

it("removes the hero art when the owner turns it off", () => {
  const { container } = show({ ...defaultHome, catalog, artwork: "none" });
  expect(container.querySelector(".home-hero-art")).toBeNull();
  expect(container.querySelector(".home-hero")).toHaveAttribute(
    "data-art",
    "none",
  );
  expect(container.querySelector('img[src*="portal-"]')).toBeNull();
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
  expect(within(first).getByText("Featured")).toHaveClass("badge");
  expect(within(first).getByRole("link", { name: "Offer a" })).toHaveAttribute(
    "href",
    "/games/mobile-legends/packages/pack-a",
  );
  expect(first.querySelector(".home-offer-price")).toHaveTextContent(
    "USD 24.90 Original price USD 29.90",
  );
  expect(within(first).getByText("3 remaining")).toBeInTheDocument();
  expect(within(first).getByText("Ends in 2 days")).toBeInTheDocument();
  expect(
    within(section).getByRole("link", { name: "All Mobile Legends offers" }),
  ).toHaveAttribute("href", "/games/mobile-legends");
  expect(screen.queryByText("Offer news")).toBeNull();
  expect(screen.queryByText("Offer gone")).toBeNull();
  expect(screen.queryByText("Offer ended")).toBeNull();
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
      name: "Rank boosts, diamonds and accounts.",
    }),
  ).toBeInTheDocument();
  expect(screen.getByText(/No games are open yet\./)).toBeInTheDocument();
  expect(screen.queryByRole("navigation", { name: /services/ })).toBeNull();
  expect(screen.queryByRole("link", { name: "Sell your account" })).toBeNull();
  expect(screen.queryByRole("region", { name: /Sell your/ })).toBeNull();
  expect(data.paths.some((path) => path.includes("/discovery"))).toBe(false);
  expect(screen.getByText(/More games coming: Dota 2\./)).toBeInTheDocument();
});

it("names the live game in the sell section and shows its scene only as an aperture", () => {
  const { container } = show();
  const sell = screen.getByRole("region", {
    name: "Sell your Mobile Legends account",
  });
  expect(
    within(sell).getByRole("link", { name: "Start selling" }),
  ).toHaveAttribute("href", "/sell/new");
  const art = container.querySelector(".home-sell-art img");
  expect(art).toHaveAttribute("loading", "lazy");
  expect(art).toHaveAttribute("alt", "");
});
