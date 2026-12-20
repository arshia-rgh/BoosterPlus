import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GameCards from "./game-cards";
import type { Listing } from "./model";
import type { GameFigures } from "./catalog-figures";

type Game = Listing["games"][number];
function game(name: string, capabilities: Game["capabilities"] = []): Game {
  return {
    id: name,
    slug: name.toLowerCase(),
    name,
    description: "",
    asset: "",
    asset_alt: "",
    published: true,
    paused: false,
    archived: false,
    revision: 1,
    capabilities,
  };
}
const activeBoost = {
  service: "boost" as const,
  state: "active" as const,
  description: "",
  reason: "",
};
const activeNews = { ...activeBoost, service: "news" as const };

// Each live row reads its game's published figures; none by default.
beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(new Response(null, { status: 404 })),
  );
});
afterEach(() => vi.restoreAllMocks());
const figures = {
  game_id: "game",
  release_id: "release",
  as_of: "2026-11-10T00:00:00Z",
  stale_at: "2099-01-01T00:00:00Z",
  services: ["boost", "accounts", "shop", "news"],
  region_examples: [],
  offer_floor: 100,
  service_floors: { boost: 12, accounts: 3, shop: 140 },
  support_24_7: true,
};

it("groups live, paused and not-open games, and links only live rows (R-037, card #370)", () => {
  const games = [
    {
      ...game("Placeholder"),
      description: "Boosting is not available for Placeholder yet.",
    },
    { ...game("Paused", [activeBoost]), paused: true },
    game("NewsOnly", [activeNews]),
    game("PausedService", [{ ...activeBoost, state: "paused" }, activeNews]),
    game("MobileLegends", [activeBoost, activeNews]),
  ];
  const original = [...games];
  const { container } = render(
    <MemoryRouter>
      <GameCards games={games} headingLevel={2} intent="?path=custom" />
    </MemoryRouter>,
  );
  // Open, then paused, then not open; slug order inside each group.
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(["Live games", "Paused", "Not open yet"]);
  expect(
    screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
  ).toEqual([
    "MobileLegends",
    "Paused",
    "PausedService",
    "NewsOnly",
    "Placeholder",
  ]);
  // Only the open game links: its services (news is not a chip) and Open.
  // News does not count, so a news-only game is not open (card #370).
  expect(
    screen.getAllByRole("link").map((row) => row.getAttribute("href")),
  ).toEqual([
    "/games/mobilelegends/boosting",
    "/games/mobilelegends?path=custom",
  ]);
  expect(
    screen.getByRole("link", { name: "Open MobileLegends" }),
  ).toHaveTextContent("Open");
  // Paused games stay listed: rows that are not links, no "Open".
  const paused = screen.getByRole("region", { name: "Paused" });
  expect(
    within(paused)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual([
    "PausedPausedOrdering is paused for this game.",
    "PausedServicePausedBoosting · paused",
  ]);
  expect(within(paused).queryByRole("link")).toBeNull();
  // Not-open games: their names and state, no links or art.
  const later = screen.getByRole("region", { name: "Not open yet" });
  expect(
    within(later)
      .getAllByRole("heading", { level: 3 })
      .map((item) => item.textContent),
  ).toEqual(["NewsOnly", "Placeholder"]);
  expect(within(later).queryByRole("link")).toBeNull();
  expect(container.querySelector("img")).toBeNull();
  // No closed game's catalog description, no counts.
  expect(container).not.toHaveTextContent(/not available for|\d/);
  // No alerts exist yet, so there is no "Get notified" (R-037).
  expect(screen.queryByText(/notif/i)).toBeNull();
  expect(games).toEqual(original);
});

it("shows every offered service in the shared order, with a count only from ten up", async () => {
  vi.mocked(globalThis.fetch).mockImplementation(() =>
    Promise.resolve(Response.json(figures)),
  );
  const services = ["news", "shop", "accounts", "boost"] as const;
  render(
    <MemoryRouter>
      <GameCards
        games={[
          game(
            "Mobile Legends",
            services.map((service) => ({ ...activeBoost, service })),
          ),
        ]}
      />
    </MemoryRouter>,
  );
  const chips = () =>
    [...document.querySelectorAll(".game-row-chips .game-chip")].map(
      (chip) => chip.textContent,
    );
  // The figure is its own tabular span (#642), so the count spans two text nodes.
  await waitFor(() => {
    expect(chips()).toContain("Shop · 140+ items");
  });
  // Shared order, whatever order the catalog stores them in; Accounts (3)
  // stays under ten, so it carries no count, and News is not a chip.
  expect(chips()).toEqual([
    "Boosting · 12+ options",
    "Shop · 140+ items",
    "Accounts",
  ]);
});

it("keeps off services hidden and a game with only a paused service out of the live rows", () => {
  render(
    <MemoryRouter>
      <GameCards
        games={[
          game("News paused", [
            { ...activeBoost, state: "off" },
            { ...activeNews, state: "paused" },
          ]),
        ]}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("region", { name: "Live games" })).toBeNull();
  expect(screen.getByText("News paused")).toBeVisible();
  expect(screen.queryByText(/Boosting/)).not.toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("treats a game with no capability list as not open (card #370) and reacts to changed availability", () => {
  const legacy = game("Legacy");
  delete legacy.capabilities;
  const next = game("Next", [activeBoost]);
  const view = render(
    <MemoryRouter>
      <GameCards games={[game("Off"), legacy, next]} />
    </MemoryRouter>,
  );
  const opens = () => screen.getAllByRole("link", { name: /^Open / });
  expect(opens().map((el) => el.getAttribute("href"))).toEqual(["/games/next"]);
  expect(
    within(screen.getByRole("region", { name: "Not open yet" })).getByText(
      "Legacy",
    ),
  ).toBeVisible();
  view.rerender(
    <MemoryRouter>
      <GameCards games={[{ ...legacy, paused: true }, next]} />
    </MemoryRouter>,
  );
  expect(opens()).toHaveLength(1);
  expect(
    within(screen.getByRole("region", { name: "Paused" })).getByRole(
      "heading",
      {
        name: "Legacy",
      },
    ),
  ).toBeVisible();
  expect(screen.queryByRole("region", { name: "Not open yet" })).toBeNull();
});

it("renders nothing for an empty filtered game list", () => {
  const { container } = render(
    <MemoryRouter>
      <GameCards games={[]} />
    </MemoryRouter>,
  );
  expect(container).toBeEmptyDOMElement();
});

it("shows a server-read count from the first render, with no request (round 7)", () => {
  const services = ["boost", "shop"] as const;
  render(
    <MemoryRouter>
      <GameCards
        games={[
          game(
            "Mobile Legends",
            services.map((service) => ({ ...activeBoost, service })),
          ),
        ]}
        figures={{
          "mobile legends": {
            path: "/catalog/games/mobile%20legends/figures",
            data: figures as GameFigures,
            at: Date.parse("2026-11-10T00:00:00Z"),
          },
        }}
      />
    </MemoryRouter>,
  );
  // The count is there at once, so it never pushes the chips.
  expect(document.querySelector(".game-row-chips")).toHaveTextContent(
    "Boosting · 12+ optionsShop · 140+ items",
  );
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it("shows no count from stale figures (round 8, F7)", async () => {
  vi.mocked(globalThis.fetch).mockImplementation(() =>
    Promise.resolve(
      Response.json({ ...figures, stale_at: "2020-01-01T00:00:00Z" }),
    ),
  );
  render(
    <MemoryRouter>
      <GameCards
        games={[game("Mobile Legends", [{ ...activeBoost, service: "shop" }])]}
      />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(globalThis.fetch).toHaveBeenCalled();
  });
  expect(document.querySelector(".game-row-chips")).toHaveTextContent(/^Shop$/);
});
