import { itemAmount, itemPicture, ShopPlate, shopKind } from "../shop/artwork";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { PlateAmount, PlateName, TilePlate } from "../ui/tile-plate";
import type { DiscoveryView } from "./public-discovery";
import { RankEmblem, plainRank, rankArtwork } from "./rank-emblem";

// The plate's own facts only, so the home's catalog cards (card #384) can
// build one from a package or shop item.
type Offer = Pick<
  DiscoveryView["promotions"][number],
  "target" | "title" | "rank_route" | "account_rank" | "skin_count"
>;

/**
 * P-2: a featured or highlight card shows its item's own plate face, as in
 * its list. AE8: the title is printed once, under the plate, so the plate
 * never repeats it. AF2: a package shows the rank pair of its published
 * route and an account its published rank emblem with any published skin
 * total (backend `rank_route`, `account_rank`, `skin_count`); a shop amount
 * shows its numeral; anything else names its kind.
 */
const kindNames = (t: Translator) =>
  ({
    package: t("featuredPlate.kind.package", {
      defaultValue: "Boost package",
    }),
    account: t("featuredPlate.kind.account", { defaultValue: "Account" }),
    news: t("featuredPlate.kind.news", { defaultValue: "News" }),
    shop: t("featuredPlate.kind.shop", { defaultValue: "In-game item" }),
  }) as const;

export function FeaturedPlate({ offer, slug }: { offer: Offer; slug: string }) {
  const { t } = useI18n("catalog");
  if (
    offer.target === "shop" &&
    (itemAmount(offer.title) || itemPicture(offer.title))
  )
    return <ShopPlate title={offer.title} regions={[]} unavailable={false} />;
  const route = offer.rank_route;
  // A featured pair fits only its own two names: the offer carries no rank
  // set, and featured plates never sit beside the boosting-list plates.
  if (offer.target === "package" && route)
    return (
      <TilePlate>
        <span className="plate-ranks">
          <RankEmblem
            slug={slug}
            source={rankArtwork(slug, route.from.label)}
            name={route.from.label}
            fit={[route.to.label]}
          />
          <Icon name="arrow-right" directional />
          <RankEmblem
            slug={slug}
            source={rankArtwork(slug, route.to.label)}
            name={route.to.label}
            fit={[route.from.label]}
          />
        </span>
        <span className="plate-ranks-label">
          {t("public.rankPair", {
            defaultValue: "{{from}} → {{to}}",
            from: route.from.label,
            to: route.to.label,
          })}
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
          <RankEmblem slug={slug} source={emblem} name={plainRank(rank)} />
          {skins !== undefined && (
            <span className="plate-account-count">
              <PlateAmount
                amount={String(skins)}
                unit={t("featuredPlate.skins", { defaultValue: "skins" })}
              />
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
      <PlateName name={kindNames(t)[offer.target]} />
    </TilePlate>
  );
}
