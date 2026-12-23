import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import type { DiscoverySeed } from "../catalog/discovery-loader.server";
import { useFeaturedClock } from "../catalog/featured-time";
import {
  promotionHref,
  serviceAvailable,
  type DiscoveryView,
} from "../catalog/public-discovery";
import type { Release } from "../catalog/model";
import { RankEmblem, rankArtwork } from "../catalog/rank-emblem";
import { itemPicture, ShopItemArt } from "../shop/artwork";
import { Icon } from "../ui/icon";
import { percentLabel } from "../ui/price-line-label";

type Offer = DiscoveryView["promotions"][number];

/**
 * The promoted offer under an article (canvas Article board): the game's
 * first featured offer that can be bought now, read on the server. With none
 * there is no card.
 */
export function ArticleOffer({
  game,
  seed,
}: {
  game: Release;
  seed: DiscoverySeed;
}) {
  const { t, locale, formatMoney } = useI18n("news");
  const { promotions, release_id } = seed.data;
  const now = useFeaturedClock(
    promotions.flatMap((item) => [
      ...(item.ends_at ? [item.ends_at] : []),
      ...(item.discount?.ends_at ? [item.discount.ends_at] : []),
    ]),
    seed.data,
    seed.at,
  );
  const offer =
    release_id === game.id
      ? promotions.find(
          (item) =>
            item.target !== "news" &&
            serviceAvailable(game, item.service) &&
            Date.parse(item.starts_at) <= now &&
            (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
            // An ended sale would show a stale price.
            !(
              item.discount?.ends_at && Date.parse(item.discount.ends_at) <= now
            ) &&
            item.remaining !== 0,
        )
      : undefined;
  if (!offer) return null;
  return (
    <section
      className="article-offer ui-card"
      aria-labelledby="article-offer-title"
    >
      <div className="article-offer-media">
        <OfferPicture offer={offer} slug={game.slug} />
      </div>
      <div className="article-offer-copy">
        <p className="news-card-meta">
          {t("public.promotedOffer", { defaultValue: "Promoted offer" })}
        </p>
        <h2 id="article-offer-title">
          <bdi dir="auto">{offer.title}</bdi>
        </h2>
        <p className="game-money" data-money-slot data-money-card>
          {formatMoney(offer.amount_minor, offer.currency)}
          {offer.original_minor && (
            <>
              {" "}
              <del>
                <span className="ui-visually-hidden">
                  {t("public.originalPrice", {
                    defaultValue: "Original price",
                  })}{" "}
                </span>
                {formatMoney(offer.original_minor, offer.currency)}
              </del>
            </>
          )}
          {offer.discount && (
            <>
              {" "}
              <span className="badge" data-kind="discount">
                {t("public.percentOff", {
                  defaultValue: "{{percent}} off",
                  percent: percentLabel(offer.discount.percent_off, locale),
                })}
              </span>
            </>
          )}
        </p>
      </div>
      <Link
        className="btn"
        data-variant="secondary"
        aria-describedby="article-offer-title"
        to={promotionHref(game.slug, offer)}
      >
        {t("public.viewOffer", { defaultValue: "View offer" })}
      </Link>
    </section>
  );
}

/** Decorative: the title beside it names the offer. */
function OfferPicture({ offer, slug }: { offer: Offer; slug: string }) {
  if (offer.target === "shop" && itemPicture(offer.title))
    return (
      <ShopItemArt title={offer.title} source="" alt="" placement="tile" lazy />
    );
  const rank = offer.rank_route?.to.label ?? offer.account_rank;
  const emblem = rank && rankArtwork(slug, rank);
  if (emblem) return <RankEmblem slug={slug} source={emblem} name={rank} />;
  return (
    <Icon
      name={
        offer.target === "account"
          ? "identification-badge"
          : offer.target === "shop"
            ? "tag"
            : "package"
      }
      className="news-card-glyph"
    />
  );
}
