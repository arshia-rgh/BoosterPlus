import { CurrencyAmount, DiscountedPrice } from "../ui/price";
import { useId, useRef, type ReactNode } from "react";
import { Link } from "../portal-router";
import { BuyerBreakdown } from "./commission-fields";
import AccountGallery, {
  AccountImage,
  AccountImagePlaceholder,
  galleryPictures,
} from "./gallery";
import type { PublicListing } from "./model";
import { MediaGlyph } from "../media/glyph";
import "./account-presentation.css";
import "../ui/immersive-card.css";
import {
  accountCount,
  listedSkinsNote,
  supersededCount,
} from "./account-summary";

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
  const image = preview ? previewImage : listing.images[0];
  return (
    <article className="account-card immersive-card" aria-labelledby={titleID}>
      <div className="account-card-media immersive-media">
        {listing.video && (
          <span className="account-video-chip">
            <MediaGlyph kind="play" />
            Video
          </span>
        )}
        {image ? (
          <AccountImage
            key={image}
            src={image}
            title={`${listing.product.title} — ${preview ? "title image" : "listing preview"}`}
          />
        ) : (
          <AccountImagePlaceholder
            game={listing.game}
            message={
              preview &&
              (listing.product.media_ids.length || listing.product.thumbnail_id)
                ? "Preview image not loaded"
                : "No account screenshot"
            }
          />
        )}
      </div>
      <div className="account-card-body immersive-copy">
        <p className="account-game-label">{listing.game}</p>
        <Heading id={titleID} className="immersive-title">
          {listing.product.title}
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
  const CollectionTitle = Heading === "h2" ? "h3" : "h4";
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
        <section
          className="account-skin-collection"
          aria-label="Skin collection"
        >
          <details key={listing.release_id}>
            <summary>
              <CollectionTitle>Skin collection</CollectionTitle>
              {listedNote && <span> · {listedNote}</span>}
            </summary>
            {collection.groups.length === 0 ? (
              <p>This account has no skins.</p>
            ) : (
              collection.groups.map((g) => (
                <details key={g.category}>
                  <summary>
                    {g.category}{" "}
                    <span>
                      · {g.count} {g.count === "1" ? "skin" : "skins"}
                    </span>
                  </summary>
                  <ul>
                    {g.names.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </details>
              ))
            )}
          </details>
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
      <details>
        <summary>Sale agreement</summary>
        <p className="payment-policy">{p.sale_terms}</p>
      </details>
      <details>
        <summary>Ownership transfer</summary>
        <p className="payment-policy">{p.transfer_requirements}</p>
      </details>
      <details>
        <summary>Disputes & acknowledgement</summary>
        <p className="payment-policy">{p.dispute_terms}</p>
        <p className="payment-policy">{p.acknowledgement_terms}</p>
      </details>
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
      <h3>{listing.product.title}</h3>
    </header>
  );
}

/** One detail layout for the public listing, staff preview and accepted record. */
export function ProductTerms({
  listing,
  thumbnail = listing.images[0],
  gallery,
  purchase,
  help,
  review = false,
  accepted = false,
}: {
  listing: PublicListing;
  thumbnail?: string;
  gallery?: ReactNode;
  purchase?: ReactNode;
  help?: ReactNode;
  review?: boolean;
  /** A buyer's accepted record keeps the facts shown when they agreed. */
  accepted?: boolean;
}) {
  const galleryID = useId();
  const galleryRef = useRef<HTMLDivElement>(null);
  const count = galleryPictures(listing.images, listing.thumbnail).length;
  const mediaLabel = count
    ? `${String(count)} account screenshot${count > 1 ? "s" : ""}${listing.video ? " and video" : ""}`
    : "account video";
  const Title = purchase ? "h1" : "h3";
  const SectionTitle = purchase ? "h2" : "h3";
  return (
    <section
      className={`account-detail-record account-offer${review ? " is-review" : ""}`}
    >
      <header hidden={review} className="account-detail-title">
        <p className="account-section-label">Account marketplace</p>
        <Title>{listing.product.title}</Title>
      </header>
      <div className="account-offer-grid">
        <div hidden={review} className="account-profile">
          <div className="account-profile-thumbnail">
            {thumbnail ? (
              <AccountImage
                key={thumbnail}
                src={thumbnail}
                title={`${listing.product.title} — account thumbnail`}
              />
            ) : (
              <AccountImagePlaceholder
                game={listing.game}
                message={
                  listing.product.thumbnail_id || listing.product.cover_media_id
                    ? "Preview image not loaded"
                    : "No account thumbnail"
                }
              />
            )}
          </div>
          <AccountFacts listing={listing} accepted={accepted} />
          {(count > 0 || listing.video) && (
            <a
              className="account-gallery-jump"
              href={`#${galleryID}`}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                galleryRef.current?.scrollIntoView({ block: "start" });
                const gallery = galleryRef.current;
                const target =
                  gallery?.querySelector<HTMLButtonElement>("button");
                (target ?? gallery)?.focus({ preventScroll: true });
              }}
            >
              View {mediaLabel}
              <span aria-hidden="true">↓</span>
            </a>
          )}
        </div>
        <div className="account-detail-summary">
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
        </div>
        <div
          hidden={review}
          id={galleryID}
          ref={galleryRef}
          tabIndex={-1}
          className="account-offer-gallery"
        >
          <SectionTitle>Account gallery</SectionTitle>
          {gallery ?? (
            <AccountGallery
              images={listing.images}
              title={listing.product.title}
              thumbnail={listing.thumbnail}
              video={listing.video}
            />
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
      {help && (
        <div hidden={review} className="account-detail-help">
          {help}
        </div>
      )}
    </section>
  );
}
