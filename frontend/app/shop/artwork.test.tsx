import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadRequestI18n } from "../i18n/request.server";
import ShopArtwork, {
  itemAmount,
  itemPicture,
  sharedGameArt,
  ShopItemArt,
  ShopPlate,
} from "./artwork";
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
  // Without an amount or an item picture the card shows the item's name in
  // type (R-066), drawn from an attribute so it isn't repeated as page text;
  // never the "P" mark.
  rerender(
    <ShopArtwork
      placement="card"
      source="/catalog-assets/game-mlbb-640.jpg"
      alt=""
      amountTile="Starlight Membership · Malaysia"
    />,
  );
  const tile = container.querySelector(".shop-amount-tile");
  expect(tile).toHaveAttribute("data-name", "Starlight Membership");
  expect(tile).toBeEmptyDOMElement();
  expect(container.querySelector(".card-art-fallback")).toBeNull();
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
    new Request("https://playora.test/fr/games/mlbb/news"),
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

it("maps titles to the asset 2 item pictures by kind and diamond tier", () => {
  expect(itemPicture("19 Diamonds · Indonesia")).toBe("diamonds-tier1");
  expect(itemPicture("86 Diamonds · Global")).toBe("diamonds-tier1");
  expect(itemPicture("100 Diamonds")).toBe("diamonds-tier2");
  expect(itemPicture("344 Diamonds · Global")).toBe("diamonds-tier2");
  expect(itemPicture("514 Diamonds")).toBe("diamonds-tier3");
  expect(itemPicture("1,412 Diamonds")).toBe("diamonds-tier3");
  expect(itemPicture("2,195 Diamonds")).toBe("diamonds-tier4");
  expect(itemPicture("6000 Diamonds · Global")).toBe("diamonds-tier4");
  expect(itemPicture("Weekly Diamond Pass")).toBe("pass-weekly");
  expect(itemPicture("Elite Bundle")).toBe("bundle");
  expect(itemPicture("Collector Bundle · Global")).toBe("bundle");
  for (const title of [
    "Twilight Pass",
    "Starlight Membership",
    "55 Tickets",
    "0 Diamonds",
    "Diamonds",
  ])
    expect(itemPicture(title)).toBeUndefined();
});

it("shows the item picture on pass and bundle cards and keeps diamond cards typographic (R-066)", () => {
  const { container, rerender } = render(
    <ShopArtwork
      placement="card"
      source="/catalog-assets/game-mlbb-640.jpg"
      alt="Mobile Legends key art"
      amountTile="Weekly Diamond Pass"
    />,
  );
  const image = container.querySelector("img");
  expect(image).toHaveAttribute("data-picture", "pass-weekly");
  // Decorative: the card title names the item.
  expect(image).toHaveAttribute("alt", "");
  expect(image).toHaveAttribute(
    "srcset",
    "/artwork/shop-items/pass-weekly-480.webp 480w, /artwork/shop-items/pass-weekly-960.webp 960w",
  );
  expect(container.querySelector('source[type="image/avif"]')).toHaveAttribute(
    "srcset",
    "/artwork/shop-items/pass-weekly-480.avif 480w, /artwork/shop-items/pass-weekly-960.avif 960w",
  );
  // A picture that fails to load falls back to the typed name.
  if (!image) throw new Error("Missing item picture");
  fireEvent.error(image);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".shop-amount-tile")).toHaveAttribute(
    "data-name",
    "Weekly Diamond Pass",
  );
  rerender(
    <ShopArtwork placement="card" source="" alt="" amountTile="Elite Bundle" />,
  );
  expect(container.querySelector("img")).toHaveAttribute(
    "data-picture",
    "bundle",
  );
  // Diamond packs keep the typed amount on cards.
  rerender(
    <ShopArtwork
      placement="card"
      source=""
      alt=""
      amountTile="275 Diamonds · Global"
    />,
  );
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".shop-amount-tile")).toHaveTextContent(
    "275Diamonds",
  );
  // On the item's own page a diamond pack shows its tier picture.
  rerender(<ShopArtwork source="" alt="" amountTile="275 Diamonds · Global" />);
  expect(container.querySelector("img")).toHaveAttribute(
    "data-picture",
    "diamonds-tier2",
  );
  // Staff-uploaded artwork still wins.
  rerender(
    <ShopArtwork
      placement="card"
      source="/catalog-assets/item.webp"
      alt="Item artwork"
      amountTile="Weekly Diamond Pass"
    />,
  );
  expect(screen.getByRole("img", { name: "Item artwork" })).toBeInTheDocument();
  expect(container.querySelector("[data-picture]")).toBeNull();
});

it("puts the item picture in the card plate under the amount, and drops it on failure", () => {
  const { container } = render(
    <ShopPlate title="86 Diamonds · Global" regions={[]} unavailable={false} />,
  );
  const picture = container.querySelector("img.tile-plate-picture");
  expect(picture).toHaveAttribute("data-picture", "diamonds-tier1");
  // Decorative: the card title names the item.
  expect(picture).toHaveAttribute("alt", "");
  expect(container.querySelector(".tile-plate-numeral")).toHaveTextContent(
    "86",
  );
  fireEvent.error(picture as Element);
  expect(container.querySelector("img.tile-plate-picture")).toBeNull();
  expect(container.querySelector(".tile-plate-numeral")).toHaveTextContent(
    "86",
  );
});

it("keeps a type-only plate for items without a picture", () => {
  const { container } = render(
    <ShopPlate title="Starlight Membership" regions={[]} unavailable={false} />,
  );
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".tile-plate-name")).toHaveTextContent(
    "Starlight Membership",
  );
});

it("keeps an item's own art and shows the cut-out only for shared or missing art (#561)", () => {
  const { container, rerender } = render(
    <ShopItemArt
      title="55 Diamonds · Global"
      source="/catalog-assets/item.webp"
      alt="Item artwork"
      placement="tile"
    />,
  );
  expect(screen.getByRole("img", { name: "Item artwork" })).toHaveAttribute(
    "src",
    "/catalog-assets/item.webp",
  );
  // The product page's own art is its LCP: fetched at high priority.
  rerender(
    <ShopItemArt
      title="55 Diamonds · Global"
      source="/catalog-assets/item.webp"
      alt="Item artwork"
      placement="content"
      priority
    />,
  );
  expect(screen.getByRole("img", { name: "Item artwork" })).toHaveAttribute(
    "fetchpriority",
    "high",
  );
  for (const source of ["/catalog-assets/game-mlbb-640.jpg", ""]) {
    rerender(
      <ShopItemArt
        title="55 Diamonds · Global"
        source={source}
        alt="Item artwork"
        placement="tile"
      />,
    );
    expect(container.querySelector("img.shop-item-cutout")).toHaveAttribute(
      "data-picture",
      "diamonds-tier1",
    );
  }
  // R-066: no cut-out and only the shared art: the typed name, not a blank.
  rerender(
    <ShopItemArt
      title="Monthly Diamond Pass"
      source="/catalog-assets/game-mlbb-640.jpg"
      alt="Item artwork"
      placement="content"
    />,
  );
  expect(container.querySelector(".shop-amount-tile")).toHaveAttribute(
    "data-name",
    "Monthly Diamond Pass",
  );
});
