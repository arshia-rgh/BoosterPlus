import { itemAmount, itemPicture, ShopPlate, shopKind } from "../shop/artwork";
import { Icon } from "../ui/icon";
import { PlateAmount, PlateName, TilePlate } from "../ui/tile-plate";
import type { DiscoveryView } from "./public-discovery";
import { RankEmblem, rankArtwork } from "./rank-emblem";

type Offer = DiscoveryView["promotions"][number];

/**
 * P-2: a featured or highlight card shows its item's own plate face, as in
 * its list. AE8: the title is printed once, under the plate, so the plate
 * never repeats it. AF2: a package shows the rank pair of its published
 * route and an account its published rank emblem with any published skin
 * total (backend `rank_route`, `account_rank`, `skin_count`); a shop amount
 * shows its numeral; anything else names its kind.
 */
const kindNames = {
  package: "Boost package",
  account: "Account",
  news: "News",
  shop: "In-game item",
} as const;

export function FeaturedPlate({ offer, slug }: { offer: Offer; slug: string }) {
  if (
    offer.target === "shop" &&
    (itemAmount(offer.title) || itemPicture(offer.title))
  )
    return <ShopPlate title={offer.title} regions={[]} unavailable={false} />;
  const route = offer.rank_route;
  if (offer.target === "package" && route)
    return (
      <TilePlate>
        <span className="plate-ranks">
          <RankEmblem source={rankArtwork(slug, route.from.label)} />
          <Icon name="arrow-right" />
          <RankEmblem source={rankArtwork(slug, route.to.label)} />
        </span>
        <span className="plate-ranks-label">
          {route.from.label} → {route.to.label}
        </span>
      </TilePlate>
    );
  const rank = offer.account_rank;
  if (offer.target === "account" && rank) {
    const emblem = rankArtwork(slug, rank);
    const skins = offer.skin_count;
    // As AccountPlate: with no emblem art the plate names the rank.
    if (!emblem)
      return (
        <TilePlate align="end">
          <PlateName name={rank} />
        </TilePlate>
      );
    return (
      <TilePlate>
        <span className="plate-account">
          <RankEmblem source={emblem} />
          {skins !== undefined && (
            <span className="plate-account-count">
              <PlateAmount amount={String(skins)} unit="skins" />
            </span>
          )}
        </span>
      </TilePlate>
    );
  }
  return (
    <TilePlate
      align="end"
      glyph={
        offer.target === "news"
          ? "newspaper"
          : offer.target === "package"
            ? "package"
            : offer.target === "shop"
              ? shopKind(offer.title).glyph
              : undefined
      }
    >
      <PlateName name={kindNames[offer.target]} />
    </TilePlate>
  );
}
