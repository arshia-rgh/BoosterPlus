import { render, screen } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { ArticleOffer } from "./article-offer";
import { NewsHighlights } from "./highlights";
import { emptyConfiguration, type Release } from "../catalog/model";
import {
  discoveryViewSchema,
  type DiscoveryView,
} from "../catalog/public-discovery";

const NOW = Date.parse("2026-10-30T12:00:00Z");
const hour = (n: number) => new Date(NOW + n * 3_600_000).toISOString();
afterEach(() => {
  vi.useRealTimers();
});

const configuration = emptyConfiguration("Example");
const release: Release = {
  id: "release",
  game_id: "game",
  slug: "example",
  version: 1,
  paused: false,
  created_at: hour(-9),
  configuration: {
    ...configuration,
    discovery: {
      capabilities: (["boost", "accounts", "shop", "news"] as const).map(
        (service) => ({
          service,
          state: service === "accounts" ? "off" : "active",
          description: "",
          reason: "",
        }),
      ),
      promotions: [],
    },
  },
};
type Offer = DiscoveryView["promotions"][number];
const offer = (fields: Partial<Offer>): Offer => ({
  key: "pack",
  title: "Diamonds pack",
  description: "",
  service: "shop",
  target: "shop",
  product_id: "p1",
  release_id: "r",
  currency: "USD",
  amount_minor: "500",
  starts_at: hour(-1),
  priority: 1,
  indicative: true,
  ...fields,
});
const guide = offer({
  key: "guide",
  title: "Featured guide",
  service: "news",
  target: "news",
  article_slug: "guide",
  article_image: "/catalog-assets/test.webp",
  article_image_alt: "Guide cover",
  currency: "",
  amount_minor: "",
});
const seed = (promotions: Offer[], release_id = "release") => ({
  path: "/catalog/games/example/discovery?metrics=off",
  at: NOW,
  data: {
    game_id: "game",
    release_id,
    capabilities: [] as unknown as DiscoveryView["capabilities"],
    promotions,
  },
});

async function show(promotions: Offer[], release_id?: string) {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  const value = seed(promotions, release_id);
  const router = createMemoryRouter(
    [
      {
        id: "routes/game-shell",
        path: "/",
        loader: () => ({ ...release, initialDiscovery: value }),
        element: <Outlet />,
        children: [
          {
            index: true,
            element: (
              <>
                <p>Page</p>
                <NewsHighlights />
                <ArticleOffer game={release} seed={value} />
              </>
            ),
          },
        ],
      },
    ],
    { initialEntries: ["/"] },
  );
  const view = render(<RouterProvider router={router} />);
  await screen.findByText("Page");
  return view;
}

it("shows even one featured article, with its own picture and no price (#641)", async () => {
  await show([guide]);
  const region = screen.getByRole("region", { name: "News highlights" });
  expect(region).toHaveTextContent("News · Example");
  expect(screen.getByRole("img", { name: "Guide cover" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Featured guide" })).toHaveAttribute(
    "href",
    "/games/example/news/guide",
  );
  expect(region.querySelector("[data-money-slot]")).toBeNull();
  // An article is never the promoted offer.
  expect(screen.queryByText("Promoted offer")).toBeNull();
});

it("promotes the first offer that can be bought now", async () => {
  await show([
    guide,
    offer({ key: "off", service: "accounts", target: "account" }),
    offer({ key: "later", starts_at: hour(1) }),
    offer({ key: "ended", ends_at: hour(-1) }),
    offer({ key: "gone", remaining: 0 }),
    offer({ key: "good", title: "Weekly pass", original_minor: "900" }),
  ]);
  const region = screen.getByRole("region", { name: "Weekly pass" });
  expect(region).toHaveTextContent(/5\.00.*Original price.*9\.00/);
  expect(screen.getByRole("link", { name: "View offer" })).toHaveAttribute(
    "href",
    "/games/example/shop/p1",
  );
});

it("shows neither for another release, an ended article or no offers", async () => {
  for (const [promotions, id] of [
    [[guide, offer({})], "other"],
    [[{ ...guide, ends_at: hour(-1) }], "release"],
    [[], "release"],
  ] as [Offer[], string][]) {
    const view = await show(promotions, id);
    expect(screen.queryByRole("region")).toBeNull();
    view.unmount();
  }
});

it("reads an article's picture from the offers response", () => {
  const promotion = discoveryViewSchema.shape.promotions.parse([guide])[0];
  expect(promotion?.article_image).toBe("/catalog-assets/test.webp");
});
