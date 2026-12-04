import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { AccountCard, ProductTerms } from "./account-presentation";
import { ownScreenshots } from "./account-type-card";
import type { PublicListing } from "./model";

const listing: PublicListing = {
  id: "account",
  release_id: "release",
  game: "Mobile Legends",
  slug: "mobile-legends",
  state: "published",
  images: ["/catalog-assets/game-mlbb-640.jpg"],
  product: {
    title: "Glory account",
    description: "Exact published description",
    region: "Europe",
    rank: "Mythical Glory 60★",
    hero_count: 120,
    skin_count: 412,
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "10500",
    sale_terms: "Exact sale agreement",
    transfer_requirements: "Exact transfer requirements",
    dispute_terms: "Exact dispute terms",
    acknowledgement_terms: "Exact acknowledgement terms",
    dispute_hours: 168,
    delivery_min_hours: 24,
    delivery_max_hours: 72,
  },
};

it("never counts the game's shared key art as an account screenshot (R-070)", () => {
  expect(
    ownScreenshots([
      "/catalog-assets/game-mlbb-640.jpg",
      "/api/v1/artwork/1b4e28ba-2fa1-11d2-883f-0016d3cca427/wide",
    ]),
  ).toEqual(["/api/v1/artwork/1b4e28ba-2fa1-11d2-883f-0016d3cca427/wide"]);
});

it("shows the typographic card on the card and the detail when only stand-in art exists", () => {
  const { container } = render(
    <MemoryRouter>
      <AccountCard listing={listing} />
      <ProductTerms listing={listing} />
    </MemoryRouter>,
  );
  // No stand-in picture and no "Reviewed screenshot" caption anywhere.
  expect(container.querySelector('img[src*="catalog-assets"]')).toBeNull();
  expect(container.textContent).not.toMatch(/Reviewed screenshot/);
  // P-2: the card shows the typographic plate (rank emblem and the skin
  // count); the detail keeps the typographic card.
  const plate = container.querySelector(".plate-card .tile-plate");
  expect(plate?.querySelector("img[data-rank]")).toHaveAttribute(
    "data-rank",
    "glory",
  );
  expect(plate?.querySelector(".tile-plate-numeral")).toHaveTextContent("412");
  const cards = container.querySelectorAll(".account-type-card");
  expect([...cards].map((card) => card.getAttribute("data-size"))).toEqual([
    "detail",
  ]);
  // The emblem comes from the listed rank, counts from the published totals.
  const card = cards[0];
  expect(card?.querySelector("img[data-rank]")).toHaveAttribute(
    "data-rank",
    "glory",
  );
  expect(
    [...(card?.querySelectorAll("[data-count]") ?? [])].map((count) => [
      count.getAttribute("data-count"),
      count.getAttribute("data-noun"),
    ]),
  ).toEqual([
    ["120", "heroes"],
    ["412", "skins"],
  ]);
});
