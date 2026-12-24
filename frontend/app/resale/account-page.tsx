import { useEffect, useRef, useState, type ReactNode } from "react";
import { plainRank, RankEmblem, rankArtwork } from "../catalog/rank-emblem";
import { useI18n } from "../i18n/provider";
import { formatDuration } from "../media/video-model";
import { MediaGlyph } from "../media/glyph";
import { MediaViewer } from "../media/viewer";
import { CurrencyAmount, percentLabel } from "../ui/price";
import { TitleText } from "../ui/title-text";
import {
  AccountAgreements,
  AccountDeliveryFacts,
} from "./account-presentation";
import {
  accountCount,
  listedSkinsNote,
  supersededCount,
} from "./account-summary";
import { ownScreenshots } from "./account-type-card";
import { Icon } from "../ui/icon";
import { Button } from "../ui/primitives";
import { discountedBuyerAmounts } from "./commission-fields";
import { AccountImage, useAccountMedia } from "./gallery";
import type { PublicListing } from "./model";

/** The public account page, as the AccountDetail board draws it (card #562). */
export function AccountPage({
  listing,
  purchase,
}: {
  listing: PublicListing;
  /** The buy card. */
  purchase: ReactNode;
}) {
  const { t } = useI18n("resale");
  const { product } = listing;
  return (
    <div className="account-page">
      <div className="account-page-top">
        <h1 className="game-h1">
          <bdi>
            <TitleText text={product.title} />
          </bdi>
        </h1>
        <Pictures listing={listing} />
      </div>
      {/* Before the facts, so a phone meets it under the pictures. */}
      <div className="account-page-side">{purchase}</div>
      <div className="account-page-rest">
        <Facts listing={listing} />
        <section className="account-page-card">
          <h2 className="game-h3">
            {t("accountPresentation.sellerSDescription", {
              defaultValue: "Seller’s description",
            })}
          </h2>
          {product.selling_point && (
            <p dir="auto" className="account-page-text">
              {product.selling_point}
            </p>
          )}
          <p dir="auto" className="account-page-text">
            {product.description}
          </p>
        </section>
        <Collection key={listing.release_id} listing={listing} />
        <section className="account-page-card">
          <h2 className="game-h3">
            {t("market.deliveryInspection", {
              defaultValue: "Delivery & inspection",
            })}
          </h2>
          <AccountDeliveryFacts listing={listing} />
          <div className="account-page-terms">
            <AccountAgreements listing={listing} />
          </div>
        </section>
      </div>
    </div>
  );
}

/** A fact the listing doesn't have is left out. */
function Facts({ listing }: { listing: PublicListing }) {
  const { t, formatNumber } = useI18n("resale");
  const { product } = listing;
  const art =
    rankArtwork(listing.slug, product.rank) ??
    rankArtwork(listing.slug, plainRank(product.rank));
  const count = (kind: "heroes" | "skins") => {
    const value = accountCount(product, kind);
    return typeof value === "number" ? formatNumber(value) : value;
  };
  const facts: [string, string | undefined][] = [
    [
      t("accountPresentation.region", { defaultValue: "Region" }),
      product.region,
    ],
    [
      t("accountPresentation.heroes", { defaultValue: "Heroes" }),
      count("heroes"),
    ],
    [t("accountPresentation.skins", { defaultValue: "Skins" }), count("skins")],
  ];
  return (
    <dl className="account-page-facts">
      {product.rank && (
        <div>
          <dt>{t("accountPresentation.rank", { defaultValue: "Rank" })}</dt>
          <dd data-rank="">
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
          </dd>
        </div>
      )}
      {facts.map(
        ([label, value]) =>
          value && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <bdi>{value}</bdi>
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}

const SKINS_SHOWN = 8;

/** The skins by name, then the seller's other facts. */
function Collection({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const { product } = listing;
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // The button is gone; the list it opened takes the focus.
    if (all) list.current?.focus({ preventScroll: true });
  }, [all]);
  const names = product.skin_collection?.groups.flatMap((group) => group.names);
  const facts = product.attributes.filter(
    (item) => !supersededCount(product, item.label),
  );
  if (!names && !facts.length) return null;
  const total = accountCount(product, "skins");
  const skins = (count: number) =>
    t("accountPresentation.skinCount", {
      defaultValue: "{{count, number}} skins",
      count,
    });
  return (
    <section className="account-page-card">
      <div className="account-page-card-head">
        <h2 className="game-h3">
          {names
            ? t("accountPresentation.skinCollection", {
                defaultValue: "Skin collection",
              })
            : t("market.accountDetails", { defaultValue: "Account details" })}
        </h2>
        {!!names?.length && (
          <span>
            {total === names.length
              ? skins(total)
              : listedSkinsNote(product, t)}
          </span>
        )}
      </div>
      {names?.length === 0 && (
        <p className="account-page-text">
          {product.skin_count
            ? skins(product.skin_count)
            : t("accountPresentation.thisAccountHasNoSkins", {
                defaultValue: "This account has no skins.",
              })}
        </p>
      )}
      {!!names?.length && (
        <ul className="account-skins" ref={list} tabIndex={-1}>
          {(all ? names : names.slice(0, SKINS_SHOWN)).map((name, index) => (
            // Two groups may list the same skin.
            <li key={index} dir="auto">
              {name}
            </li>
          ))}
        </ul>
      )}
      {!!names && names.length > SKINS_SHOWN && !all && (
        <Button
          variant="text"
          data-size="sm"
          onClick={() => {
            setAll(true);
          }}
        >
          {t("accountPresentation.showAllSkins", {
            defaultValue: "Show all {{count, number}} skins",
            count: names.length,
          })}
        </Button>
      )}
      {!!facts.length && (
        <dl
          className="account-page-details"
          data-after={names ? true : undefined}
        >
          {facts.map((item) => (
            <div key={item.label}>
              <dt dir="auto">{item.label}</dt>
              <dd dir="auto">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

/** Up to three tiles; each opens the viewer, which has every picture. */
function Pictures({ listing }: { listing: PublicListing }) {
  const { t, locale } = useI18n("resale");
  const { title } = listing.product;
  const video = listing.video;
  const { pictures, items, viewer, markFailed } = useAccountMedia({
    images: ownScreenshots(listing.images),
    title,
    thumbnail: listing.thumbnail,
    video,
  });
  if (!items.length)
    return (
      <div className="account-page-card account-pictures-none">
        <Icon name="images" />
        <div>
          <strong>
            {t("gallery.noScreenshotsProvided", {
              defaultValue: "No screenshots provided",
            })}
          </strong>
          <span>
            {t("gallery.useTheDetailsOrAsk", {
              defaultValue:
                "Use the details below, or ask us about this account.",
            })}
          </span>
        </div>
      </div>
    );
  // The video comes second, where a tile always shows it.
  const media =
    video && pictures.length > 1
      ? [...items.slice(0, 1), ...items.slice(-1), ...items.slice(1, -1)]
      : items;
  const count = media.length;
  return (
    <section
      className="account-pictures"
      data-count={Math.min(count, 3)}
      aria-label={t("accountPresentation.accountGallery", {
        defaultValue: "Account gallery",
      })}
    >
      {media.slice(0, 3).map((item, index) => {
        const all = index === 2 && count > 3;
        const length =
          item.kind === "video" && item.durationMs
            ? formatDuration(item.durationMs, locale)
            : "";
        return (
          <div className="account-picture" key={item.src}>
            {item.kind === "image" ? (
              <AccountImage
                src={item.src}
                title=""
                eager={index === 0}
                onFail={() => {
                  markFailed(item.src);
                }}
              />
            ) : (
              <span className="account-picture-play">
                {pictures[0] && <AccountImage src={pictures[0]} title="" />}
                <span>
                  <MediaGlyph kind="play" />
                </span>
              </span>
            )}
            {(all || length) && (
              <span className="account-picture-label" aria-hidden="true">
                {all
                  ? t("gallery.all", {
                      defaultValue: "All {{count, number}}",
                      count,
                    })
                  : length}
              </span>
            )}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={
                all
                  ? t("gallery.openAllPictures", {
                      defaultValue: "Open all {{count, number}} pictures",
                      count,
                    })
                  : item.kind === "image"
                    ? t("gallery.openPictureOf", {
                        defaultValue:
                          "Open picture {{number, number}} of {{total, number}}",
                        number: index + 1,
                        total: count,
                      })
                    : length
                      ? t("gallery.playVideoLength", {
                          defaultValue: "Play video, {{length}}",
                          length,
                        })
                      : t("gallery.playVideo", { defaultValue: "Play video" })
              }
              onClick={(event) => {
                viewer.open(index, {
                  autoplay: item.kind === "video",
                  opener: event.currentTarget,
                });
              }}
            />
          </div>
        );
      })}
      <MediaViewer
        {...viewer.props}
        items={media}
        framed
        label={t("gallery.accountMedia", { defaultValue: "Account media" })}
      />
    </section>
  );
}

/** "Mobile Legends · Mythical Glory · Europe" under an account's title. */
export function accountLine({ game, product }: PublicListing) {
  return [game, product.rank, product.region].filter(Boolean).join(" · ");
}

/** Account price · Buyer commission (5%) · Total price, from the server. */
export function BuyRows({
  listing,
  percent = false,
}: {
  listing: PublicListing;
  /** Names the discount in the row; the buy card has a pill for it. */
  percent?: boolean;
}) {
  const { t, locale } = useI18n("resale");
  const { product, price } = listing;
  const { commission } = product;
  const discount = price?.discount;
  const parts = discountedBuyerAmounts(listing);
  const rows: {
    label: string;
    amount: string;
    was?: string | undefined;
    total?: boolean;
  }[] = [];
  if (commission)
    rows.push(
      {
        label:
          percent && discount && parts
            ? t("market.accountPriceOff", {
                defaultValue: "Account price, {{percent}} off",
                percent: percentLabel(discount.percent_off, locale),
              })
            : t("market.accountPrice", { defaultValue: "Account price" }),
        amount: parts?.base ?? commission.base_minor,
        was: parts && commission.base_minor,
      },
      {
        label: t("market.buyerCommission5", {
          defaultValue: "Buyer commission (5%)",
        }),
        amount: parts?.fee ?? commission.fee_minor,
      },
    );
  // A listing without the server's discounted parts shows the reduction itself.
  if (discount && commission && !parts)
    rows.push({
      label: `${t("commissionFields.discount", {
        defaultValue: "Discount",
      })} (${percentLabel(discount.percent_off, locale)})`,
      amount: "-" + discount.amount_off_minor,
    });
  rows.push({
    label: t("accountPresentation.totalPrice", { defaultValue: "Total price" }),
    amount: price?.amount_minor ?? product.amount_minor,
    was: discount && !commission ? price.original_minor : undefined,
    total: true,
  });
  return (
    <dl
      className="account-buy-rows"
      aria-label={t("commissionFields.accountPriceBreakdown", {
        defaultValue: "Account price breakdown",
      })}
    >
      {rows.map((row) => (
        <div key={row.label} data-total={row.total}>
          <dt>{row.label}</dt>
          <dd className="game-money">
            {row.was && (
              <>
                <s className="ui-price-was">
                  <span className="ui-visually-hidden">
                    {t("ui:price.originalPrice", {
                      defaultValue: "Original price",
                    })}{" "}
                  </span>
                  <CurrencyAmount
                    currency={product.currency}
                    amount={row.was}
                  />
                </s>{" "}
              </>
            )}
            <CurrencyAmount currency={product.currency} amount={row.amount} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
