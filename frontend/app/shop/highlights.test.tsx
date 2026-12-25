import { act, render, screen, waitFor, within } from "@testing-library/react";
import { useContext } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { FeaturedAccounts } from "../catalog/featured-accounts";
import { GameDiscovery } from "../catalog/game-discovery";
import { emptyConfiguration, type Release } from "../catalog/model";
import type { DiscoveryView } from "../catalog/public-discovery";
import { get } from "../identity/api";
import { ShopHighlights } from "./highlights";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.mocked(get).mockReset();
});

const DAY = 86_400_000;
const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const release: Release = {
  id: "release",
  game_id: "game",
  slug: "example",
  version: 1,
  paused: false,
  created_at: "2026-10-01T00:00:00Z",
  configuration: emptyConfiguration("Example"),
};
const offer = (key: string, fields: Record<string, unknown> = {}) => ({
  key,
  title: "565 Diamonds",
  description: "Staff description",
  service: "shop",
  target: "shop",
  product_id: key,
  variant: "global",
  quantity: 1,
  release_id: "product-release",
  currency: "USD",
  amount_minor: "999",
  starts_at: at(-DAY),
  priority: 1,
  indicative: true,
  ...fields,
});

const discount = { percent_off: 10, amount_off_minor: "111", token: "s" };
const discovery = "/catalog/games/example/discovery?metrics=off";
const view = (promotions: unknown[]) =>
  ({
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    promotions,
  }) as unknown as DiscoveryView;
function page(...promotions: unknown[]) {
  return (
    <MemoryRouter>
      <GameDiscovery
        release={release}
        selected="shop"
        discoverySeed={{
          path: discovery,
          data: view(promotions),
          at: Date.now(),
        }}
      >
        <ShopHighlights slug="example" game="Example" />
      </GameDiscovery>
    </MemoryRouter>
  );
}
async function show(...promotions: unknown[]) {
  render(page(...promotions));
  const section = await screen.findByRole("region", {
    name: "Shop highlights",
  });
  return within(section).getAllByRole("listitem");
}

it("draws each featured shop offer as the shop's card with the product's own picture", async () => {
  vi.mocked(get).mockImplementation((path) =>
    path.endsWith("/own")
      ? Promise.resolve({
          definition: {
            asset: "/api/v1/artwork/11111111-1111-4111-8111-111111111111/wide",
          },
        })
      : Promise.reject(new Error("unavailable")),
  );
  const [own, failed] = await show(
    offer("own", { remaining: 4 }),
    offer("failed", { title: "Weekly Diamond Pass" }),
  );
  expect(own).toHaveClass("shop-tile");
  expect(own).toHaveTextContent("Shop · Example");
  expect(own).toHaveTextContent("4 remaining");
  expect(own).not.toHaveTextContent("Staff description");
  expect(own?.querySelector("[data-money-slot]")).toHaveTextContent(
    /^USD 9\.99$/,
  );
  expect(own?.querySelector(".badge")).toBeNull();
  await waitFor(() => {
    expect(own?.querySelector("img")?.getAttribute("src")).toContain(
      "/api/v1/artwork/11111111-1111-4111-8111-111111111111/",
    );
  });
  const link = within(own as HTMLElement).getByRole("link");
  expect(link).toHaveAttribute(
    "href",
    "/games/example/shop/own?variant=global&quantity=1",
  );
  // #489: isolated, so Arabic keeps "565 Diamonds" in its own order.
  expect(link.querySelector("bdi")).toHaveTextContent("565 Diamonds");
  // A product that did not load keeps its card, with the title's picture.
  expect(failed?.querySelector("[data-picture=pass-weekly]")).not.toBeNull();
  expect(screen.getAllByText(/^Not reserved\./)).toHaveLength(1);
  // #1038: the hub's columns and price row, so whole amounts and the price
  // on the last line come from one rule.
  expect(own?.parentElement).toHaveClass("game-offers");
  expect(own?.querySelector("[data-picked] .game-amount")).toHaveTextContent(
    "USD 9.99",
  );
});

it("shows a discount as a badge on the picture and a struck price, and an ended one as updating", async () => {
  vi.mocked(get).mockRejectedValue(new Error("unavailable"));
  const sale = (ends_at: string) => ({
    original_minor: "1110",
    discount: { percent_off: 10, amount_off_minor: "111", ends_at, token: "s" },
  });
  const [current, ended] = await show(
    offer("current", sale(at(DAY))),
    offer("ended", { ...sale(at(-1000)), remaining: 18 }),
  );
  // `data-on` gives the badge its solid ground over any artwork.
  expect(
    current?.querySelector('.shop-tile-media .badge[data-on="picture"]'),
  ).toHaveTextContent("10% off");
  expect(current?.querySelector("[data-money-slot]")).toHaveTextContent(
    "USD 9.99 Original price USD 11.10",
  );
  expect(current?.querySelector("del")).toHaveTextContent("USD 11.10");
  expect(current).toHaveTextContent("Discount ends");
  const slot = ended?.querySelector("[data-money-slot]");
  expect(slot).toHaveTextContent(/^Updating price…$/);
  expect(slot).toHaveAttribute("data-updating");
  expect(ended?.querySelector(".badge")).toBeNull();
  expect(ended).not.toHaveTextContent("USD");
  expect(ended).not.toHaveTextContent(/ends/i);
  expect(ended).toHaveTextContent("18 remaining");
});

it("keeps the cards and the focus while an ended sale is read again", async () => {
  let answer: (value: DiscoveryView) => void = () => undefined;
  vi.mocked(get).mockImplementation((path) =>
    path === discovery
      ? new Promise((resolve) => {
          answer = resolve;
        })
      : Promise.reject(new Error("unavailable")),
  );
  const [ended] = await show(
    offer("ended", {
      original_minor: "1110",
      discount: { ...discount, ends_at: at(-1000) },
    }),
    offer("other"),
  );
  const link = within(ended as HTMLElement).getByRole("link");
  link.focus();
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      discovery,
      expect.anything(),
      expect.anything(),
    );
  });
  expect(ended).toBeVisible();
  expect(ended).toHaveTextContent("Updating price…");
  expect(link).toHaveFocus();
  act(() => {
    answer(view([offer("ended", { amount_minor: "1110" }), offer("other")]));
  });
  await waitFor(() => {
    expect(ended).toHaveTextContent("USD 11.10");
  });
  expect(link).toHaveFocus();
  // Read once: the kept offers must not ask for another read.
  expect(
    vi.mocked(get).mock.calls.filter(([path]) => path === discovery),
  ).toHaveLength(1);
});

it("keeps the cards when that read fails", async () => {
  vi.mocked(get).mockRejectedValue(new Error("unavailable"));
  const [ended] = await show(
    offer("ended", { discount: { ...discount, ends_at: at(-1000) } }),
    offer("other"),
  );
  await waitFor(() => {
    expect(ended?.querySelector("[data-picture]")).not.toBeNull();
  });
  expect(ended).toBeVisible();
  expect(ended).toHaveTextContent("Updating price…");
});

it("leaves out a single highlight, which only repeats an item of the list (F-09)", async () => {
  vi.mocked(get).mockRejectedValue(new Error("unavailable"));
  await expect(show(offer("only"))).rejects.toThrow();
  await waitFor(() => {
    expect(screen.queryByText("Shop highlights")).toBeNull();
  });
  expect(get).not.toHaveBeenCalled();
});

it("is in the server's page, and a slow product read hides neither card nor price", async () => {
  // Never answers, as a hanging read does until its timeout.
  vi.mocked(get).mockReturnValue(new Promise(() => undefined));
  const offers = [offer("one"), offer("two", { title: "Weekly Diamond Pass" })];
  const html = renderToString(page(...offers));
  expect(html).toContain("Shop highlights");
  expect(html).toContain("565 Diamonds");
  const cards = await show(...offers);
  for (const card of cards) {
    expect(card).toHaveTextContent("USD 9.99");
    // No stand-in that the product's own picture would replace later.
    expect(card.querySelector(".shop-tile-media")).toBeEmptyDOMElement();
  }
  expect(cards).toHaveLength(2);
});

it("falls back to the last good prices, not the first ones, when a later read fails", async () => {
  let reads = 0;
  vi.mocked(get).mockImplementation((path) => {
    reads += path === discovery ? 1 : 0;
    // The first answer has new prices and the second sale still running.
    return path === discovery && reads === 1
      ? Promise.resolve(
          view([
            offer("first", { amount_minor: "2000" }),
            offer("second", { discount: { ...discount, ends_at: at(400) } }),
            offer("third", { amount_minor: "1500" }),
          ]),
        )
      : Promise.reject(new Error("unavailable"));
  });
  const [first, second, third] = await show(
    offer("first", { discount: { ...discount, ends_at: at(-1000) } }),
    offer("second", { discount: { ...discount, ends_at: at(400) } }),
    offer("third"),
  );
  await waitFor(() => {
    expect(first).toHaveTextContent("USD 20.00");
  });
  await waitFor(() => {
    expect(reads).toBe(2);
    expect(second).toHaveTextContent("Updating price…");
  });
  expect(first).toHaveTextContent("USD 20.00");
  expect(third).toHaveTextContent("USD 15.00");
});

it("still empties the account highlights during a re-read, so they read today's prices", async () => {
  let answer: (value: DiscoveryView) => void = () => undefined;
  vi.mocked(get).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  const account = (key: string, fields = {}) =>
    offer(key, {
      service: "accounts",
      target: "account",
      listing_id: key,
      ...fields,
    });
  const Ids = () => <output>{useContext(FeaturedAccounts).join()}</output>;
  render(
    <MemoryRouter>
      <GameDiscovery
        release={release}
        selected="accounts"
        discoverySeed={{
          path: discovery,
          data: view([
            account("one", { discount: { ...discount, ends_at: at(-1000) } }),
            account("two"),
          ]),
          at: Date.now(),
        }}
      >
        <Ids />
      </GameDiscovery>
    </MemoryRouter>,
  );
  const ids = screen.getByRole("status");
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  expect(ids).toBeEmptyDOMElement();
  act(() => {
    answer(view([account("one"), account("two")]));
  });
  await waitFor(() => {
    expect(ids).toHaveTextContent("one,two");
  });
});
