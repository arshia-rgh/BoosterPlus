import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadRequestI18n } from "../i18n/request.server";
import ShopArtwork, { itemAmount, sharedGameArt } from "./artwork";
it("preserves a labeled fallback after media failure and recovers for a different local asset", () => {
  const { rerender } = render(
    <ShopArtwork source="/catalog-assets/item.webp" alt="Item artwork" />,
  );
  fireEvent.error(screen.getByRole("img", { name: "Item artwork" }));
  expect(
    screen.getByRole("img", { name: "Item artwork — artwork unavailable" }),
  ).toHaveTextContent("Artwork unavailable");
  rerender(
    <ShopArtwork source="/catalog-assets/next.webp" alt="New artwork" />,
  );
  expect(screen.getByRole("img", { name: "New artwork" })).toHaveAttribute(
    "src",
    "/catalog-assets/next.webp",
  );
  rerender(
    <ShopArtwork source="https://external.test/track" alt="Unsafe artwork" />,
  );
  expect(screen.getByRole("img")).not.toHaveAttribute("src");
});

it("overlays a Global globe without replacing the product artwork", () => {
  const { container } = render(
    <ShopArtwork
      source="/catalog-assets/item.webp"
      alt="Item artwork"
      regions={["Global"]}
    />,
  );
  expect(screen.getByRole("img", { name: "Item artwork" })).toHaveAttribute(
    "src",
    "/catalog-assets/item.webp",
  );
  expect(
    container.querySelector('.shop-region-badge svg[data-region="global"]'),
  ).toBeInTheDocument();
  expect(container.querySelector(".shop-region-badge")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});
it("keeps both SG/MY flags through loading and image failure, deduplicating regions", () => {
  const { container } = render(
    <ShopArtwork
      source="/catalog-assets/item.webp"
      alt="Item artwork"
      regions={["Singapore / Malaysia", "Singapore"]}
    />,
  );
  expect(container.querySelectorAll(".shop-region-badge img")).toHaveLength(2);
  fireEvent.error(screen.getByRole("img", { name: "Item artwork" }));
  expect(
    screen.getByRole("img", { name: /artwork unavailable/ }),
  ).toBeVisible();
  expect(container.querySelectorAll(".shop-region-badge img")).toHaveLength(2);
});
it("does not guess a flag for an unknown region or from the artwork alt", () => {
  const { container } = render(
    <ShopArtwork
      source="/catalog-assets/item.webp"
      alt="Indonesia artwork"
      regions={["Europe", "Special Indonesia offer"]}
    />,
  );
  expect(container.querySelector(".shop-region-badge")).not.toBeInTheDocument();
});
it.each([
  ["Indonesia", "id"],
  ["Brazil", "br"],
  ["Philippines", "ph"],
  ["Russia", "ru"],
  ["Türkiye", "tr"],
  ["Turkey", "tr"],
  ["United States", "us"],
])("maps %s to its country flag", (region, flag) => {
  const { container } = render(
    <ShopArtwork
      source="/catalog-assets/item.webp"
      alt="Item"
      regions={[region]}
    />,
  );
  expect(container.querySelector(".shop-region-badge img")).toHaveAttribute(
    "src",
    "/region-flags/" + flag + ".svg",
  );
});

it("shows a shared-art card item's amount instead of the game picture (§6.7)", () => {
  expect(sharedGameArt("/catalog-assets/game-mlbb-640.jpg")).toBe(true);
  expect(sharedGameArt("/catalog-assets/item.webp")).toBe(false);
  expect(itemAmount("55 Diamonds · Global")).toEqual({
    amount: "55",
    unit: "Diamonds",
  });
  expect(itemAmount("Weekly Diamond Pass")).toBeUndefined();
  const { container, rerender } = render(
    <ShopArtwork
      placement="card"
      source="/catalog-assets/game-mlbb-640.jpg"
      alt=""
      amountTile="55 Diamonds · Global"
    />,
  );
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".shop-amount-tile")).toHaveTextContent(
    "55Diamonds",
  );
  // Without an amount the card shows the PLAYORA O fallback, no words.
  rerender(
    <ShopArtwork
      placement="card"
      source="/catalog-assets/game-mlbb-640.jpg"
      alt=""
      amountTile="Weekly Diamond Pass"
    />,
  );
  expect(container.querySelector(".card-art-fallback")).toBeEmptyDOMElement();
  // Items with their own art keep it.
  rerender(
    <ShopArtwork
      placement="card"
      source="/catalog-assets/item.webp"
      alt="Item artwork"
      amountTile="55 Diamonds · Global"
    />,
  );
  expect(screen.getByRole("img", { name: "Item artwork" })).toBeInTheDocument();
});

it("uses the news page translations for unavailable artwork and preserves the author's description", async () => {
  const page = await loadRequestI18n(
    new Request("https://playora.test/games/mlbb/news?lang=fr"),
  );
  expect(page.resources.fr).not.toHaveProperty("shop");
  render(
    <I18nProvider {...page}>
      <ShopArtwork source="" alt="My original caption" />
    </I18nProvider>,
  );
  expect(
    screen.getByRole("img", {
      name: "My original caption — illustration indisponible",
    }),
  ).toHaveTextContent("Illustration indisponible");
});
