import { useState } from "react";
import { defaultGameArtwork } from "../artwork/model";
import { cardArtwork } from "../catalog/artwork";
import { GameArtSources } from "../catalog/artwork-sources";
import { plainRank, RankEmblem, rankArtwork } from "../catalog/rank-emblem";
import { useI18n } from "../i18n/provider";
import { MediaGlyph } from "../media/glyph";
import { SaveAccountButton } from "../orders/save-account";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import { CurrencyAmount, DiscountedPrice } from "../ui/price";
import { TitleText } from "../ui/title-text";
import { accountCount } from "./account-summary";
import { ownScreenshots } from "./account-type-card";
import { AccountImage } from "./gallery";
import type { PublicListing } from "./model";

/** An account on sale, as the GameAccounts board draws it (card #562). */
export function MarketCard({
  listing,
  heading: Heading,
  market,
  globalMarket,
  eager,
}: {
  listing: PublicListing;
  heading: "h2" | "h3";
  /** The list's own address, so the detail page can lead back to it. */
  market: string;
  globalMarket: boolean;
  /** The first row at 1440, where no other picture must go first. */
  eager: boolean;
}) {
  const { t } = useI18n("resale");
  const { product } = listing;
  const shot = ownScreenshots(listing.images)[0];
  const [failed, setFailed] = useState<string>();
  const art =
    rankArtwork(listing.slug, product.rank) ??
    rankArtwork(listing.slug, plainRank(product.rank));
  const heroes = accountCount(product, "heroes");
  const skins = accountCount(product, "skins");
  return (
    <li className="market-card">
      <div className="market-card-media">
        {shot && shot !== failed ? (
          <AccountImage
            src={shot}
            title=""
            eager={eager}
            onFail={() => {
              setFailed(shot);
            }}
          />
        ) : (
          <GameArt slug={listing.slug} />
        )}
        {listing.video && (
          <span className="market-card-play" aria-hidden="true">
            <MediaGlyph kind="play" />
          </span>
        )}
        <span className="market-card-shade" />
        {product.rank && (
          <span className="market-card-rank">
            {art && (
              <RankEmblem
                slug={listing.slug}
                source={art}
                name={product.rank}
              />
            )}
            <span>
              <bdi>{product.rank}</bdi>
            </span>
          </span>
        )}
      </div>
      <div className="market-card-body">
        {globalMarket && (
          <span className="market-card-game">{listing.game}</span>
        )}
        <Heading className="market-card-title">
          <Link
            className="market-card-link"
            to={`/games/${encodeURIComponent(listing.slug)}/accounts/${listing.id}`}
            state={{ market, globalMarket }}
          >
            <bdi>
              <TitleText text={product.title} />
            </bdi>
          </Link>
        </Heading>
        <p className="market-card-facts">
          {product.region && <bdi>{product.region}</bdi>}
          {heroes !== undefined && (
            <span>
              {typeof heroes === "number"
                ? t("marketCard.heroes", {
                    defaultValue: "{{count, number}} heroes",
                    count: heroes,
                  })
                : t("marketCard.heroesText", {
                    defaultValue: "Heroes: {{value}}",
                    value: heroes,
                  })}
            </span>
          )}
          {skins !== undefined && (
            <span>
              {typeof skins === "number"
                ? t("accountPresentation.skinCount", {
                    defaultValue: "{{count, number}} skins",
                    count: skins,
                  })
                : t("marketCard.skinsText", {
                    defaultValue: "Skins: {{value}}",
                    value: skins,
                  })}
            </span>
          )}
        </p>
        <div className="market-card-foot">
          <span className="game-money">
            {listing.price?.discount ? (
              <DiscountedPrice
                price={listing.price}
                size="inline"
                tone="champagne"
              />
            ) : (
              <CurrencyAmount
                currency={product.currency}
                amount={product.amount_minor}
              />
            )}
          </span>
          {product.commission && (
            <span className="game-subtle">
              {t("accountPresentation.includes5BuyerCommission", {
                defaultValue: "Includes 5% buyer commission",
              })}
            </span>
          )}
        </div>
      </div>
      <SaveAccountButton listing={listing} />
    </li>
  );
}

/** An account without a picture shows its game's own art. */
function GameArt({ slug }: { slug: string }) {
  const source = defaultGameArtwork(slug);
  return source ? (
    <picture className="market-card-art">
      <GameArtSources source={source} variant="card" />
      <img
        src={cardArtwork(source)}
        alt=""
        width={640}
        height={360}
        loading="lazy"
      />
    </picture>
  ) : (
    <Icon name="images" className="market-card-blank" />
  );
}

/** Empty cards in the real grid while the first accounts load (no shift). */
export function MarketSkeleton({ globalMarket }: { globalMarket: boolean }) {
  const { t } = useI18n("resale");
  const bar = (words: string) => (
    <span className="skeleton">
      <span>{words}</span>
    </span>
  );
  return [0, 1, 2].map((index) => (
    <li
      className="market-card market-card-skeleton"
      key={index}
      aria-hidden="true"
    >
      <div className="market-card-media">
        <span className="skeleton" />
      </div>
      {/* The real rows, so each bar is as high as its text. */}
      <div className="market-card-body">
        {globalMarket && (
          <span className="market-card-game">
            <span className="skeleton" data-w="50">
              {"\u00a0"}
            </span>
          </span>
        )}
        <div className="market-card-title">
          <span className="skeleton" data-w="50">
            {"\u00a0"}
          </span>
        </div>
        <p className="market-card-facts">
          <span className="skeleton" data-w="region">
            {"\u00a0"}
          </span>
          {bar(
            t("marketCard.heroes", {
              defaultValue: "{{count, number}} heroes",
              count: 100,
            }),
          )}
          {bar(
            t("accountPresentation.skinCount", {
              defaultValue: "{{count, number}} skins",
              count: 100,
            }),
          )}
        </p>
        <div className="market-card-foot">
          <span className="game-money">
            <span className="skeleton" data-w="price">
              {"\u00a0"}
            </span>
          </span>
          <span className="game-subtle">
            {bar(
              t("accountPresentation.includes5BuyerCommission", {
                defaultValue: "Includes 5% buyer commission",
              }),
            )}
          </span>
        </div>
      </div>
    </li>
  ));
}
