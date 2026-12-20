import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { GameDiscovery } from "./game-discovery";
import { HubOffers } from "./game-hub";
import { endLabel, nextLabelChange, relativeEnd } from "./featured-time";
import { emptyConfiguration, type Release } from "./model";

const state = vi.hoisted(
  (): {
    data: unknown;
    error: unknown;
    loading: boolean;
    reload: () => void;
  } => ({
    data: null,
    error: null,
    loading: false,
    reload: () => undefined,
  }),
);
vi.mock("../orders/resource", () => ({ useResource: () => state }));
afterEach(() => {
  state.data = null;
  vi.useRealTimers();
});

const NOW = Date.parse("2026-10-30T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const at = (ms: number) => new Date(NOW + ms).toISOString();

it("floors the time left to its largest unit and never overstates it", () => {
  const label = (ms: number, news = false) => {
    const left = relativeEnd(at(ms), NOW);
    return left ? endLabel(left, news) : null;
  };
  expect(label(14 * DAY + 5 * HOUR)).toBe("Ends in 2 weeks");
  expect(label(7 * DAY)).toBe("Ends in 1 week");
  expect(label(7 * DAY - MIN)).toBe("Ends in 6 days");
  expect(label(DAY)).toBe("Ends in 1 day");
  expect(label(DAY - MIN)).toBe("Ends in 23 hours");
  expect(label(HOUR)).toBe("Ends in 1 hour");
  expect(label(59 * MIN)).toBe("Ends in 59 minutes");
  expect(label(61_000)).toBe("Ends in 1 minute");
  expect(label(30_000)).toBe("Ends in under a minute");
  expect(label(0)).toBeNull();
  expect(label(-1)).toBeNull();
  expect(label(3 * DAY, true)).toBe("Featured for 3 more days");
  expect(label(HOUR, true)).toBe("Featured for 1 more hour");
  expect(label(10_000, true)).toBe("Featured for under a minute more");
});

it("finds the next instant the label changes", () => {
  // 2 days 5 hours left: "2 days" until exactly 2 days remain.
  expect(nextLabelChange(at(2 * DAY + 5 * HOUR), NOW)).toBe(NOW + 5 * HOUR + 1);
  // Exactly on a boundary: it changes immediately after.
  expect(nextLabelChange(at(HOUR), NOW)).toBe(NOW + 1);
  // Under a minute: the next change is the expiry.
  expect(nextLabelChange(at(30_000), NOW)).toBe(NOW + 30_000);
  expect(nextLabelChange(at(-1), NOW)).toBeNull();
});

const release: Release = {
  id: "release",
  game_id: "game",
  slug: "example",
  version: 1,
  paused: false,
  created_at: "2026-10-01T00:00:00Z",
  configuration: emptyConfiguration("Example"),
};

function offer(fields: Record<string, unknown>) {
  return {
    key: "deal",
    title: "Weekend rank push",
    description: "Reviewed terms",
    service: "boost",
    target: "package",
    package: "pack",
    variant: "basic",
    release_id: release.id,
    currency: "USD",
    amount_minor: "1000",
    starts_at: at(-HOUR),
    ends_at: at(2 * DAY + 5 * HOUR),
    priority: 1,
    indicative: true,
    ...fields,
  };
}

function show(promotions: unknown[]) {
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions,
  };
  return render(
    <MemoryRouter>
      <GameDiscovery release={release} selected={null} />
    </MemoryRouter>,
  );
}

/** The meta line of each card ("3 remaining", "Ends in 2 days"). */
function meta() {
  return [...document.querySelectorAll(".featured-row-meta > *")].map(
    (item) => item.textContent,
  );
}
function endTime(text: string) {
  const found = [...document.querySelectorAll(".featured-row-meta time")].find(
    (item) => item.textContent === text,
  );
  if (!found) throw new Error(`No end time "${text}"`);
  return found;
}

it("shows relative ends and remaining counts with sans tabular figures, and the note once (R-035, #642)", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([
    offer({ remaining: 3, remaining_basis: "limit" }),
    offer({
      key: "calm",
      title: "Calm offer",
      remaining: 4,
      remaining_basis: "limit",
    }),
    offer({
      key: "gone",
      title: "Sold out offer",
      remaining: 0,
      remaining_basis: "limit",
    }),
  ]);
  const time = endTime("Ends in 2 days");
  expect(time).toHaveAttribute("datetime", at(2 * DAY + 5 * HOUR));
  expect(time).toHaveAttribute("title", "1 Nov, 17:00 UTC");
  expect(meta()).toEqual([
    "3 remaining",
    "Ends in 2 days",
    "4 remaining",
    "Ends in 2 days",
  ]);
  // Card #642: the figures stay in the text face, tabular, not Geist Mono.
  expect(document.querySelector(".featured-row-meta .mono")).toBeNull();
  expect(
    [...document.querySelectorAll(".featured-row-meta .tabular")].map(
      (item) => item.textContent,
    ),
  ).toEqual(["3", "2", "4", "2"]);
  // No badge and no chips; the whole card is the title's link.
  expect(document.querySelector(".badge, .featured-chip")).toBeNull();
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Weekend rank push",
    "Calm offer",
  ]);
  expect(screen.queryByText("Sold out offer")).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Featured until|at last check/),
  ).not.toBeInTheDocument();
  expect(
    screen.getAllByText(
      "Not reserved. Price and availability are confirmed when you continue.",
    ),
  ).toHaveLength(1);
  // Money-check hooks on each price (OA-1).
  expect(
    document.querySelectorAll(
      ".featured-row-price[data-money-slot][data-money-card]",
    ),
  ).toHaveLength(2);
});

it("keeps a count-only card visible and refreshes its price when a sale expires", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  const reload = vi.fn();
  state.reload = reload;
  const card = offer({
    ends_at: undefined,
    remaining: 2,
    original_minor: "2000",
    discount: {
      percent_off: 50,
      amount_off_minor: "1000",
      ends_at: at(MIN),
      token: "sale",
    },
  });
  const page = show([card]);
  expect(meta()).toEqual(["2 remaining"]);
  act(() => {
    vi.advanceTimersByTime(MIN + 20);
  });
  expect(screen.getByText("Updating price…")).toBeVisible();
  expect(screen.queryByText("50% off")).not.toBeInTheDocument();
  expect(reload).toHaveBeenCalledTimes(1);
  page.unmount();
  show([offer({ ends_at: undefined, remaining: 2, amount_minor: "2000" })]);
  expect(screen.getByText("USD 20.00")).toBeVisible();
  expect(meta()).toEqual(["2 remaining"]);
});

it("advances the end label at the exact boundary with one timer", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([offer({ ends_at: at(DAY + 2 * MIN) })]);
  expect(endTime("Ends in 1 day")).toBeVisible();
  expect(vi.getTimerCount()).toBe(1);
  act(() => {
    vi.advanceTimersByTime(2 * MIN + 20);
  });
  expect(endTime("Ends in 23 hours")).toBeVisible();
  expect(vi.getTimerCount()).toBe(1);
  act(() => {
    vi.advanceTimersByTime(DAY);
  });
  expect(screen.queryByText("Weekend rank push")).not.toBeInTheDocument();
});

it("keeps news calm, states the note once and never repeats a discount end", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([
    offer({
      key: "read",
      title: "Patch notes",
      service: "news",
      target: "news",
      article_slug: "patch",
      ends_at: at(3 * DAY),
    }),
    offer({
      key: "sale",
      title: "Discounted package",
      original_minor: "2000",
      discount: {
        percent_off: 50,
        amount_off_minor: "1000",
        ends_at: at(3 * HOUR),
        token: "token",
      },
    }),
  ]);
  expect(endTime("Featured for 3 more days")).toBeVisible();
  expect(screen.getAllByText(/^Not reserved/)).toHaveLength(1);
  // The server already shortens ends_at to an earlier discount end, so the
  // card states one end time only.
  expect(screen.queryByText(/Discount ends/)).not.toBeInTheDocument();
});

it("shows a coupon price new-first with a labelled struck original", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([
    offer({
      original_minor: "2500",
      amount_minor: "2000",
      coupon_code: "SPRINGWEEKEND2026",
      coupon_version: 1,
    }),
  ]);
  const price = screen.getByText(/USD 20\.00/).closest("p");
  expect(price?.textContent).toBe("USD 20.00 Original price USD 25.00");
  expect(price?.querySelector("del")).toHaveTextContent(
    "Original price USD 25.00",
  );
});

it("renders the hub's server-read offers in the first, server-side render (BT-06, CLS)", async () => {
  const { renderToString } = await import("react-dom/server");
  state.data = {
    game_id: release.game_id,
    release_id: release.id,
    capabilities: [],
    promotions: [offer({})],
  };
  const page = (seed?: { at: number }) =>
    renderToString(
      <MemoryRouter>
        <GameDiscovery
          release={release}
          selected={null}
          discoverySeed={
            seed && {
              path: "/catalog/games/example/discovery?metrics=off",
              data: state.data as never,
              at: seed.at,
            }
          }
        />
      </MemoryRouter>,
    );
  // With the server's read time the offer is in the first HTML, labelled at
  // that instant, so nothing below it moves when the page hydrates.
  const seeded = page({ at: NOW });
  expect(seeded).toContain("Featured offers");
  expect(seeded).toContain("Weekend rank push");
  // Without a seed (other game pages) the offers wait for the browser clock.
  expect(page()).not.toContain("Featured offers");
});

// §1.3 principle 7 and F-09 (moved from scene-switching.spec, whose hub and
// service pages now read the offers on the server): a failed or mismatched
// read shows nothing and never hides the page's own content; the next good
// read shows a service page's highlights from two offers on.
it("shows nothing for a failed or mismatched read and recovers on the next one", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  const page = () =>
    render(
      <MemoryRouter>
        <GameDiscovery
          release={release}
          selected="boost"
          after={<p>Game questions</p>}
        >
          <p>Boost options</p>
        </GameDiscovery>
      </MemoryRouter>,
    );
  const views = (promotions: unknown[], release_id = release.id) => ({
    release_id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions,
  });
  const steps: [unknown, unknown, boolean][] = [
    [null, new Error("unavailable"), false],
    [
      views([offer({}), offer({ key: "second" })], "superseded-release"),
      null,
      false,
    ],
    [views([offer({})]), null, false],
    [views([offer({}), offer({ key: "second" })]), null, true],
  ];
  for (const [data, error, highlights] of steps) {
    state.data = data;
    state.error = error;
    const view = page();
    expect(screen.getByText("Boost options")).toBeVisible();
    expect(screen.getByText("Game questions")).toBeVisible();
    expect(screen.queryByText(/temporarily unavailable/i)).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Boosting highlights" }) !== null,
    ).toBe(highlights);
    view.unmount();
  }
  state.error = null;
});

// Card #560: the hub's offer cards keep the exact end on hover and a
// discount's own end when the offer has none.
it("keeps the exact end and the discount's own end on hub offer cards", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions: [
      offer({}),
      offer({
        key: "sale",
        title: "Discount only",
        ends_at: undefined,
        original_minor: "2000",
        discount: {
          percent_off: 50,
          amount_off_minor: "1000",
          ends_at: at(DAY),
          token: "sale",
        },
      }),
    ],
  };
  render(
    <MemoryRouter>
      <HubOffers
        release={{
          ...release,
          configuration: {
            ...release.configuration,
            discovery: {
              capabilities: [
                {
                  service: "boost",
                  state: "active",
                  description: "",
                  reason: "",
                },
              ],
            },
          },
        }}
        seed={null}
        priced={null}
      />
    </MemoryRouter>,
  );
  const times = [...document.querySelectorAll(".game-offer-meta time")];
  const time = times.find((item) => item.textContent === "Ends in 2 days");
  expect(time).toHaveAttribute("title", "1 Nov, 17:00 UTC");
  expect(
    [...document.querySelectorAll(".game-offer-meta span")].filter((item) =>
      item.textContent.startsWith("Discount ends "),
    ),
  ).toHaveLength(1);
});

it("shows the game's priced items when every curated offer is filtered out (A2)", () => {
  vi.setSystemTime(NOW);
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions: [
      offer({ key: "news", target: "news", title: "Patch notes" }),
      offer({ key: "old", title: "Ended push", ends_at: at(-HOUR) }),
    ],
  };
  const pack = {
    ...release.configuration.packages[0],
    key: "climb",
    name: "Starter climb",
    variants: [],
  };
  const items = { packages: [{ pack, prices: {} }], shop: [] };
  render(
    <MemoryRouter>
      <HubOffers
        release={{
          ...release,
          configuration: {
            ...release.configuration,
            discovery: {
              capabilities: [
                {
                  service: "boost",
                  state: "active",
                  description: "",
                  reason: "",
                },
              ],
            },
          },
        }}
        seed={null}
        priced={{ all: items, boost: items, shop: null } as never}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Featured offers")).toBeVisible();
  expect(screen.getByText("Starter climb")).toBeVisible();
  expect(screen.queryByText("Patch notes")).toBeNull();
  expect(screen.queryByText("Ended push")).toBeNull();
});

it("keeps a hub offer's coupon code isolated left to right (B1)", () => {
  vi.setSystemTime(NOW);
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions: [offer({ coupon_code: "SAVE-10" })],
  };
  render(
    <MemoryRouter>
      <HubOffers
        release={{
          ...release,
          configuration: {
            ...release.configuration,
            discovery: {
              capabilities: [
                {
                  service: "boost",
                  state: "active",
                  description: "",
                  reason: "",
                },
              ],
            },
          },
        }}
        seed={null}
        priced={null}
      />
    </MemoryRouter>,
  );
  const code = screen.getByText("SAVE-10");
  expect(code.tagName).toBe("STRONG");
  expect(code).toHaveClass("bidi-ltr");
  expect(code.parentElement).toHaveTextContent(
    "Code SAVE-10 is added when you continue.",
  );
});

it("keeps an open-ended hub offer when its sale ends and re-reads the price (N2)", () => {
  vi.setSystemTime(NOW);
  const reload = vi.fn();
  state.reload = reload;
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions: [
      offer({
        ends_at: undefined,
        original_minor: "2000",
        discount: {
          percent_off: 50,
          amount_off_minor: "1000",
          ends_at: at(-HOUR),
          token: "sale",
        },
      }),
    ],
  };
  render(
    <MemoryRouter>
      <HubOffers
        release={{
          ...release,
          configuration: {
            ...release.configuration,
            discovery: {
              capabilities: [
                {
                  service: "boost",
                  state: "active",
                  description: "",
                  reason: "",
                },
              ],
            },
          },
        }}
        seed={null}
        priced={null}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Weekend rank push")).toBeVisible();
  expect(reload).toHaveBeenCalledTimes(1);
});

// Card #641: the hub leaves news out, so the News tab shows a single
// featured article as its highlight; other service pages keep F-09.
it("shows a single featured article on the News tab only", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  const article = offer({
    key: "guide",
    title: "Featured editorial guide",
    service: "news",
    target: "news",
    article_slug: "guide",
    package: undefined,
    variant: undefined,
    currency: undefined,
    amount_minor: undefined,
  });
  const page = (selected: "news" | "boost", promotions: unknown[]) => {
    state.data = {
      release_id: release.id,
      game_id: release.game_id,
      capabilities: [],
      metrics: [],
      promotions,
    };
    return render(
      <MemoryRouter>
        <GameDiscovery release={release} selected={selected} />
      </MemoryRouter>,
    );
  };
  let view = page("news", [article]);
  const region = screen.getByRole("region", { name: "News highlights" });
  expect(region.querySelector("h3 a")?.getAttribute("href")).toBe(
    "/games/example/news/guide",
  );
  expect(region.querySelector(".featured-row-price")).toBeNull();
  view.unmount();
  view = page("news", []);
  expect(screen.queryByRole("region", { name: "News highlights" })).toBeNull();
  view.unmount();
  page("boost", [offer({})]);
  expect(
    screen.queryByRole("region", { name: "Boosting highlights" }),
  ).toBeNull();
});
