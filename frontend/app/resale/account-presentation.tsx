import { AccountTerm } from "./owned-terms";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { CurrencyAmount, DiscountedPrice } from "../ui/price";
import { TitleText } from "../ui/title-text";
import {
  AccountPlate,
  AccountTypeCard,
  ownScreenshots,
} from "./account-type-card";
import { useId, useState, type ReactNode } from "react";
import { Link } from "../portal-router";
import { BuyerBreakdown } from "./commission-fields";
import AccountGallery, {
  AccountImage,
  AccountImagePlaceholder,
} from "./gallery";
import type { PublicListing } from "./model";
import { MediaGlyph } from "../media/glyph";
import { Disclosure } from "../ui/primitives/disclosure";
import "./account-presentation.css";
import "../ui/immersive-card.css";
import "../ui/primitives/aperture.css";
import "./account-direction.css";
import {
  accountCount,
  listedSkinsNote,
  supersededCount,
} from "./account-summary";
import { joinSeparators } from "../ui/separators";
// Re-exported for existing callers (round 8 N-8).
export { joinSeparators };

export function AccountFacts({
  listing,
  accepted = false,
}: {
  listing: PublicListing;
  accepted?: boolean;
}) {
  const { t } = useI18n("resale");
  return (
    <dl className="account-key-facts">
      <div>
        <dt>{t("accountPresentation.rank", { defaultValue: "Rank" })}</dt>
        <dd>
          {listing.product.rank ||
            t("accountPresentation.notSpecified", {
              defaultValue: "Not specified",
            })}
        </dd>
      </div>
      <div>
        <dt>{t("accountPresentation.region", { defaultValue: "Region" })}</dt>
        <dd>
          {listing.product.region ||
            t("accountPresentation.notSpecified", {
              defaultValue: "Not specified",
            })}
        </dd>
      </div>
      <div>
        <dt>{t("accountPresentation.heroes", { defaultValue: "Heroes" })}</dt>
        <dd>
          {accountCount(listing.product, "heroes") ??
            t("accountPresentation.notSpecified", {
              defaultValue: "Not specified",
            })}
        </dd>
      </div>
      <div>
        <dt>{t("accountPresentation.skins", { defaultValue: "Skins" })}</dt>
        <dd>
          {accountCount(listing.product, "skins", accepted) ??
            t("accountPresentation.notSpecified", {
              defaultValue: "Not specified",
            })}
        </dd>
      </div>
    </dl>
  );
}

export function AccountPrice({
  listing,
  summary = false,
}: {
  listing: PublicListing;
  summary?: boolean;
}) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <div className="account-total">
      <span className="account-price-label">
        {summary
          ? t("accountPresentation.purchaseSummary", {
              defaultValue: "Purchase summary",
            })
          : t("accountPresentation.totalPrice", {
              defaultValue: "Total price",
            })}
      </span>
      {listing.price?.discount ? (
        <DiscountedPrice price={listing.price} size="card" tone="champagne" />
      ) : (
        <strong>
          {/^[1-9][0-9]{0,11}$/.test(p.amount_minor) ? (
            <CurrencyAmount currency={p.currency} amount={p.amount_minor} />
          ) : (
            t("accountPresentation.priceAwaitingReview", {
              defaultValue: "Price awaiting review",
            })
          )}
        </strong>
      )}
      {p.commission && !summary && (
        <small>
          {t("accountPresentation.includes5BuyerCommission", {
            defaultValue: "Includes 5% buyer commission",
          })}
        </small>
      )}
    </div>
  );
}

/** One presentation for the marketplace and the private staff card preview. */
export function AccountCard({
  listing,
  heading: Heading = "h3",
  market,
  globalMarket,
  preview = false,
  previewImage,
}: {
  listing: PublicListing;
  heading?: "h2" | "h3" | "h4";
  market?: string;
  globalMarket?: boolean;
  preview?: boolean;
  previewImage?: string | undefined;
}) {
  const { t, i18n } = useI18n("resale");
  const titleID = useId();
  // R-070: shared key art is a stand-in, never the account's screenshot.
  // Owner, 29 November 2026: a public card shows the listing's own
  // thumbnail in its plate; without one (or when it fails) the typographic
  // plate stands in.
  const image = preview ? previewImage : undefined;
  const shot = ownScreenshots(listing.images)[0];
  const [shotFailed, setShotFailed] = useState(false);
  const videoChip = listing.video && (
    <span className="account-video-chip">
      <Trans
        i18n={i18n}
        t={t}
        i18nKey="accountPresentation.video"
        defaults="<content/> Video"
        values={{}}
        components={{ content: <MediaGlyph kind="play" /> }}
      />
    </span>
  );
  return (
    <article
      className={
        preview
          ? "account-card immersive-card"
          : "account-card immersive-card plate-card"
      }
      aria-labelledby={titleID}
    >
      {!preview && shot && !shotFailed ? (
        <div className="tile-plate tile-plate-photo">
          {videoChip && <span className="tile-plate-marker">{videoChip}</span>}
          <AccountImage
            key={shot}
            src={shot}
            title={t("accountPresentation.titleImage", {
              defaultValue: "{{title}} — title image",
              title: listing.product.title,
            })}
            onFail={() => {
              setShotFailed(true);
            }}
          />
        </div>
      ) : !preview ? (
        <AccountPlate listing={listing} marker={videoChip} />
      ) : (
        <div
          className="account-card-media immersive-media aperture"
          data-size="card"
        >
          {videoChip}
          {image ? (
            <AccountImage
              key={image}
              src={image}
              title={t("accountPresentation.titleImage", {
                defaultValue: "{{title}} — title image",
                title: listing.product.title,
              })}
            />
          ) : listing.product.media_ids.length ||
            listing.product.thumbnail_id ? (
            <AccountImagePlaceholder
              game={listing.game}
              message={t("accountPresentation.previewImageNotLoaded", {
                defaultValue: "Preview image not loaded",
              })}
            />
          ) : (
            <AccountTypeCard listing={listing} />
          )}
        </div>
      )}
      <div className="account-card-body immersive-copy">
        <p className="account-game-label">{listing.game}</p>
        <Heading id={titleID} className="immersive-title">
          {/* AE5: a wrapped title never starts a line with "·". */}
          <TitleText text={listing.product.title} />
        </Heading>
        <AccountFacts listing={listing} />
        {listing.product.selling_point && (
          <p className="immersive-excerpt">{listing.product.selling_point}</p>
        )}
        <AccountPrice listing={listing} />
        {preview ? (
          <span className="account-preview-label">
            {t("accountPresentation.accountCardPreviewPrivate", {
              defaultValue: "Account card preview · private",
            })}
          </span>
        ) : (
          <Link
            className="immersive-link"
            preventScrollReset
            to={`/games/${encodeURIComponent(listing.slug)}/accounts/${listing.id}`}
            state={{ market, globalMarket }}
            aria-describedby={titleID}
          >
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="accountPresentation.viewAccount"
              defaults="View account <detail/>"
              values={{}}
              components={{
                detail: (
                  <span className="immersive-arrow" aria-hidden="true">
                    →
                  </span>
                ),
              }}
            />
          </Link>
        )}
      </div>
    </article>
  );
}

export function AccountDescription({
  listing,
  heading: Heading = "h3",
  accepted = false,
}: {
  listing: PublicListing;
  heading?: "h2" | "h3";
  accepted?: boolean;
}) {
  const { t } = useI18n("resale");
  const CollectionLevel = Heading === "h2" ? 3 : 4;
  const attributes = listing.product.attributes.filter(
    (a) => !supersededCount(listing.product, a.label, accepted),
  );
  const collection = listing.product.skin_collection;
  // A total with no groups names nothing, so there is nothing to disclose.
  const showCollection =
    !!collection &&
    (collection.groups.length > 0 || !listing.product.skin_count);
  // An older accepted record keeps the plain heading its buyer saw.
  const listedNote =
    accepted && listing.product.skin_count === undefined
      ? undefined
      : listedSkinsNote(listing.product, t);
  return (
    <section
      className="account-description"
      aria-label={t("accountPresentation.aboutThisAccount", {
        defaultValue: "About this account",
      })}
    >
      <Heading>
        {t("accountPresentation.aboutThisAccount", {
          defaultValue: "About this account",
        })}
      </Heading>
      {listing.product.selling_point && (
        <div className="account-selling-point">
          <span>
            {t("accountPresentation.sellerSDescription", {
              defaultValue: "Seller’s description",
            })}
          </span>
          <p>{listing.product.selling_point}</p>
        </div>
      )}
      <p className="payment-policy">{listing.product.description}</p>
      {showCollection && (
        // Not a named landmark: the Disclosure's own region carries the
        // "Skin collection" name, and two would collide (axe landmark-unique).
        <section className="account-skin-collection">
          <Disclosure
            key={listing.release_id}
            headingLevel={CollectionLevel}
            summary={
              <>
                {t("accountPresentation.skinCollection", {
                  defaultValue: "Skin collection",
                })}
                {listedNote && <span> · {listedNote}</span>}
              </>
            }
          >
            {collection.groups.length === 0 ? (
              <p>
                {t("accountPresentation.thisAccountHasNoSkins", {
                  defaultValue: "This account has no skins.",
                })}
              </p>
            ) : (
              collection.groups.map((g) => (
                <Disclosure
                  key={g.category}
                  summary={
                    <>
                      {g.category}{" "}
                      <span>
                        ·{" "}
                        {t("accountPresentation.skinCount", {
                          defaultValue: "{{count, number}} skins",
                          count: Number(g.count),
                        })}
                      </span>
                    </>
                  }
                >
                  <ul>
                    {g.names.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </Disclosure>
              ))
            )}
          </Disclosure>
        </section>
      )}
      {!!attributes.length && (
        <dl className="account-detail-facts">
          {attributes.map((a) => (
            <div key={a.label}>
              <dt>{a.label}</dt>
              <dd>{a.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function AccountDeliveryFacts({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <dl className="account-delivery-facts">
      <div>
        <dt>
          {t("accountPresentation.estimatedDelivery", {
            defaultValue: "Estimated delivery",
          })}
        </dt>
        <dd>
          {t("accountPresentation.hoursAfterVerifiedPayment", {
            defaultValue:
              "{{deliveryMinHours}}–{{deliveryMaxHours}} hours after verified payment",
            deliveryMinHours: p.delivery_min_hours,
            deliveryMaxHours: p.delivery_max_hours,
          })}
        </dd>
      </div>
      <div>
        <dt>
          {t("accountPresentation.initialInspection", {
            defaultValue: "Initial inspection",
          })}
        </dt>
        <dd>
          {t("accountPresentation.hoursAfterYouAcknowledgeDelivery", {
            defaultValue:
              "{{disputeHours}} hours after you acknowledge delivery",
            disputeHours: p.dispute_hours,
          })}
        </dd>
      </div>
    </dl>
  );
}

export function AccountAgreements({
  listing,
  accepted = false,
}: {
  listing: PublicListing;
  accepted?: boolean;
}) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <>
      <p className="account-rights-note">
        {t("accountPresentation.theInspectionPeriodDoesNotEndYour", {
          defaultValue:
            "The inspection period does not end your protected refund or support rights.",
        })}
      </p>
      <Disclosure
        summary={t("accountPresentation.saleAgreement", {
          defaultValue: "Sale agreement",
        })}
      >
        <p className="payment-policy">
          <AccountTerm value={p.sale_terms} original={accepted} />
        </p>
      </Disclosure>
      <Disclosure
        summary={t("accountPresentation.ownershipTransfer", {
          defaultValue: "Ownership transfer",
        })}
      >
        <p className="payment-policy">
          <AccountTerm value={p.transfer_requirements} original={accepted} />
        </p>
      </Disclosure>
      <Disclosure
        summary={t("accountPresentation.disputesAcknowledgement", {
          defaultValue: "Disputes & acknowledgement",
        })}
      >
        <p className="payment-policy">
          <AccountTerm value={p.dispute_terms} original={accepted} />
        </p>
        <p className="payment-policy">
          <AccountTerm value={p.acknowledgement_terms} original={accepted} />
        </p>
      </Disclosure>
    </>
  );
}

/**
 * The same complete agreements as plain text, for the ConsentCheckbox box when
 * a buyer accepts them (DESIGN §6.9): never inside a disclosure.
 */
export function AccountAgreementText({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const p = listing.product;
  return (
    <>
      <p>
        {t("accountPresentation.theInspectionPeriodDoesNotEndYour", {
          defaultValue:
            "The inspection period does not end your protected refund or support rights.",
        })}
      </p>
      <h3>
        {t("accountPresentation.saleAgreement", {
          defaultValue: "Sale agreement",
        })}
      </h3>
      <p className="payment-policy">
        <AccountTerm value={p.sale_terms} original />
      </p>
      <h3>
        {t("accountPresentation.ownershipTransfer", {
          defaultValue: "Ownership transfer",
        })}
      </h3>
      <p className="payment-policy">
        <AccountTerm value={p.transfer_requirements} original />
      </p>
      <h3>
        {t("accountPresentation.disputesAcknowledgement", {
          defaultValue: "Disputes & acknowledgement",
        })}
      </h3>
      <p className="payment-policy">
        <AccountTerm value={p.dispute_terms} original />
      </p>
      <p className="payment-policy">
        <AccountTerm value={p.acknowledgement_terms} original />
      </p>
    </>
  );
}

/** Complete published/accepted terms; disclosures change presentation, never content. */
export function AccountConditions({
  listing,
  heading: Heading = "h3",
  accepted = false,
}: {
  listing: PublicListing;
  heading?: "h2" | "h3";
  accepted?: boolean;
}) {
  const { t } = useI18n("resale");
  return (
    <section
      className="account-conditions"
      aria-label={t("accountPresentation.saleTerms", {
        defaultValue: "Sale terms",
      })}
    >
      <Heading>
        {t("accountPresentation.deliveryBuyerTerms", {
          defaultValue: "Delivery & buyer terms",
        })}
      </Heading>
      <AccountDeliveryFacts listing={listing} />
      <AccountAgreements listing={listing} accepted={accepted} />
    </section>
  );
}

export function AccountTitle({ listing }: { listing: PublicListing }) {
  return (
    <header className="account-detail-title">
      <p className="account-game-label">{listing.game}</p>
      <h3>{joinSeparators(listing.product.title)}</h3>
    </header>
  );
}

/**
 * One detail layout for the public listing, staff preview and accepted record
 * (04 §7.2, DESIGN §7.4 product detail): one gallery in the media column
 * (cover in an aperture, thumbnail row, viewer) and a sticky panel with the
 * h1, the labelled facts and the purchase. The card-only thumbnail stays on
 * the card; the detail never shows the media twice.
 */
export function ProductTerms({
  listing,
  gallery,
  purchase,
  help,
  review = false,
  accepted = false,
}: {
  listing: PublicListing;
  /** The card's thumbnail; shown on the card only (kept for callers). */
  thumbnail?: string;
  gallery?: ReactNode;
  purchase?: ReactNode;
  help?: ReactNode;
  review?: boolean;
  /** A buyer's accepted record keeps the facts shown when they agreed. */
  accepted?: boolean;
}) {
  const { t } = useI18n("resale");
  const Title = purchase ? "h1" : "h3";
  const SectionTitle = purchase ? "h2" : "h3";
  return (
    <section
      className={`account-detail-record account-offer${review ? " is-review" : ""}`}
    >
      <div className="account-offer-grid">
        <div
          hidden={review}
          className="account-offer-gallery"
          role="region"
          aria-label={t("accountPresentation.accountGallery", {
            defaultValue: "Account gallery",
          })}
        >
          {gallery ??
            // R-070: without its own screenshots or video the listing shows
            // the typographic card, never shared key art.
            (ownScreenshots(listing.images).length || listing.video ? (
              <AccountGallery
                images={ownScreenshots(listing.images)}
                title={listing.product.title}
                thumbnail={listing.thumbnail}
                video={listing.video}
                fallback={
                  <AccountTypeCard
                    listing={listing}
                    size="detail"
                    accepted={accepted}
                  />
                }
              />
            ) : (
              <AccountTypeCard
                listing={listing}
                size="detail"
                accepted={accepted}
              />
            ))}
        </div>
        <div className="account-detail-summary">
          <header hidden={review} className="account-detail-title">
            <p className="account-section-label">
              {t("accountPresentation.account", {
                defaultValue: "{{game}} account",
                game: listing.game,
              })}
            </p>
            <Title>{joinSeparators(listing.product.title)}</Title>
          </header>
          <div hidden={review} className="account-profile">
            <AccountFacts listing={listing} accepted={accepted} />
          </div>
          {purchase ?? (
            <div className="account-purchase">
              <AccountPrice listing={listing} />
              {listing.product.commission && (
                <BuyerBreakdown
                  price={listing.product.commission}
                  listing={listing}
                />
              )}
            </div>
          )}
          {help && (
            <div hidden={review} className="account-detail-help">
              {help}
            </div>
          )}
        </div>
        <div hidden={review} className="account-offer-info">
          <AccountDescription
            listing={listing}
            heading={SectionTitle}
            accepted={accepted}
          />
          <AccountConditions
            listing={listing}
            heading={SectionTitle}
            accepted={accepted}
          />
        </div>
      </div>
    </section>
  );
}
