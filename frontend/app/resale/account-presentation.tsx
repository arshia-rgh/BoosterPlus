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
  return (
    <dl className="account-key-facts">
      <div>
        <dt>Rank</dt>
        <dd>{listing.product.rank || "Not specified"}</dd>
      </div>
      <div>
        <dt>Region</dt>
        <dd>{listing.product.region || "Not specified"}</dd>
      </div>
      <div>
        <dt>Heroes</dt>
        <dd>{accountCount(listing.product, "heroes") ?? "Not specified"}</dd>
      </div>
      <div>
        <dt>Skins</dt>
        <dd>
          {accountCount(listing.product, "skins", accepted) ?? "Not specified"}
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
  const p = listing.product;
  return (
    <div className="account-total">
      <span className="account-price-label">
        {summary ? "Purchase summary" : "Total price"}
      </span>
      {listing.price?.discount ? (
        <DiscountedPrice price={listing.price} size="card" tone="champagne" />
      ) : (
        <strong>
          {/^[1-9][0-9]{0,11}$/.test(p.amount_minor) ? (
            <CurrencyAmount currency={p.currency} amount={p.amount_minor} />
          ) : (
            "Price awaiting review"
          )}
        </strong>
      )}
      {p.commission && !summary && <small>Includes 5% buyer commission</small>}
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
      <MediaGlyph kind="play" />
      Video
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
            title={`${listing.product.title} — title image`}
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
              title={`${listing.product.title} — title image`}
            />
          ) : listing.product.media_ids.length ||
            listing.product.thumbnail_id ? (
            <AccountImagePlaceholder
              game={listing.game}
              message="Preview image not loaded"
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
            Account card preview · private
          </span>
        ) : (
          <Link
            className="immersive-link"
            preventScrollReset
            to={`/games/${encodeURIComponent(listing.slug)}/accounts/${listing.id}`}
            state={{ market, globalMarket }}
            aria-describedby={titleID}
          >
            View account{" "}
            <span className="immersive-arrow" aria-hidden="true">
              →
            </span>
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
      : listedSkinsNote(listing.product);
  return (
    <section className="account-description" aria-label="About this account">
      <Heading>About this account</Heading>
      {listing.product.selling_point && (
        <div className="account-selling-point">
          <span>Seller’s description</span>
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
                Skin collection
                {listedNote && <span> · {listedNote}</span>}
              </>
            }
          >
            {collection.groups.length === 0 ? (
              <p>This account has no skins.</p>
            ) : (
              collection.groups.map((g) => (
                <Disclosure
                  key={g.category}
                  summary={
                    <>
                      {g.category}{" "}
                      <span>
                        · {g.count} {g.count === "1" ? "skin" : "skins"}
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
  const p = listing.product;
  return (
    <dl className="account-delivery-facts">
      <div>
        <dt>Estimated delivery</dt>
        <dd>
          {p.delivery_min_hours}–{p.delivery_max_hours} hours after verified
          payment
        </dd>
      </div>
      <div>
        <dt>Initial inspection</dt>
        <dd>{p.dispute_hours} hours after you acknowledge delivery</dd>
      </div>
    </dl>
  );
}

export function AccountAgreements({ listing }: { listing: PublicListing }) {
  const p = listing.product;
  return (
    <>
      <p className="account-rights-note">
        The inspection period does not end your protected refund or support
        rights.
      </p>
      <Disclosure summary="Sale agreement">
        <p className="payment-policy">{p.sale_terms.trim()}</p>
      </Disclosure>
      <Disclosure summary="Ownership transfer">
        <p className="payment-policy">{p.transfer_requirements.trim()}</p>
      </Disclosure>
      <Disclosure summary="Disputes & acknowledgement">
        <p className="payment-policy">{p.dispute_terms.trim()}</p>
        <p className="payment-policy">{p.acknowledgement_terms.trim()}</p>
      </Disclosure>
    </>
  );
}

/**
 * The same complete agreements as plain text, for the ConsentCheckbox box when
 * a buyer accepts them (DESIGN §6.9): never inside a disclosure.
 */
export function AccountAgreementText({ listing }: { listing: PublicListing }) {
  const p = listing.product;
  return (
    <>
      <p>
        The inspection period does not end your protected refund or support
        rights.
      </p>
      <h3>Sale agreement</h3>
      <p className="payment-policy">{p.sale_terms.trim()}</p>
      <h3>Ownership transfer</h3>
      <p className="payment-policy">{p.transfer_requirements.trim()}</p>
      <h3>Disputes &amp; acknowledgement</h3>
      <p className="payment-policy">{p.dispute_terms.trim()}</p>
      <p className="payment-policy">{p.acknowledgement_terms.trim()}</p>
    </>
  );
}

/** Complete published/accepted terms; disclosures change presentation, never content. */
export function AccountConditions({
  listing,
  heading: Heading = "h3",
}: {
  listing: PublicListing;
  heading?: "h2" | "h3";
}) {
  return (
    <section className="account-conditions" aria-label="Sale terms">
      <Heading>Delivery &amp; buyer terms</Heading>
      <AccountDeliveryFacts listing={listing} />
      <AccountAgreements listing={listing} />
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
          aria-label="Account gallery"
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
            <p className="account-section-label">{listing.game} account</p>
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
          <AccountConditions listing={listing} heading={SectionTitle} />
        </div>
      </div>
    </section>
  );
}
