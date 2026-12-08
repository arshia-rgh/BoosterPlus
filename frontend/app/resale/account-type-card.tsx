import { sharedGameArt } from "../shop/artwork";
import { RankEmblem, plainRank, rankArtwork } from "../catalog/rank-emblem";
import { accountCount } from "./account-summary";
import type { PublicListing } from "./model";
import "./account-type-card.css";
import type { ReactNode } from "react";
import { PlateAmount, PlateName, TilePlate } from "../ui/tile-plate";

/**
 * R-070: a listing's own screenshots. The game's shared key art is a stand-in,
 * never a screenshot of the account, so it never counts as one.
 */
export function ownScreenshots(images: readonly string[]) {
  return images.filter((image) => !sharedGameArt(image));
}

/** The rank's emblem family from a listed rank ("Mythical Glory 60★"). */
function emblemFor(slug: string, rank: string) {
  return rankArtwork(slug, rank) ?? rankArtwork(slug, plainRank(rank));
}

/**
 * R-070: a listing without its own screenshot shows a typographic card on
 * --surface-2: the rank emblem at 64 px and the hero and skin counts in
 * tabular figures. It repeats facts the card states in words, so it is
 * decorative.
 */
export function AccountTypeCard({
  listing,
  size = "card",
  accepted = false,
}: {
  listing: PublicListing;
  size?: "card" | "detail";
  /** An accepted record keeps the counts its buyer saw (AccountFacts). */
  accepted?: boolean;
}) {
  const heroes = accountCount(listing.product, "heroes");
  const skins = accountCount(listing.product, "skins", accepted);
  // The counts are drawn from attributes (CSS content): the card repeats
  // facts the page states in words, so they are not page text twice.
  return (
    <div className="account-type-card" data-size={size} aria-hidden="true">
      <RankEmblem
        slug={listing.slug}
        source={emblemFor(listing.slug, listing.product.rank)}
        name={plainRank(listing.product.rank)}
      />
      {(heroes !== undefined || skins !== undefined) && (
        <span className="account-type-counts">
          {heroes !== undefined && (
            <span data-count={String(heroes)} data-noun="heroes" />
          )}
          {skins !== undefined && (
            <span data-count={String(skins)} data-noun="skins" />
          )}
        </span>
      )}
    </div>
  );
}

/**
 * P-2: an account's card plate: the listing's rank emblem (80 px, 64 px on
 * phones) on the left and, when the listing publishes a skin count, that
 * count as a numeral on the right; otherwise the emblem is centred. With
 * no emblem art the plate names the rank instead. Screenshots stay in the
 * account's own gallery, off the card.
 */
export function AccountPlate({
  listing,
  marker,
}: {
  listing: PublicListing;
  marker?: ReactNode;
}) {
  const emblem = emblemFor(listing.slug, listing.product.rank);
  const skins = accountCount(listing.product, "skins");
  if (!emblem)
    return (
      <TilePlate align="end" marker={marker}>
        <PlateName name={listing.product.rank} />
      </TilePlate>
    );
  return (
    <TilePlate marker={marker}>
      <span className="plate-account">
        <RankEmblem
          slug={listing.slug}
          source={emblem}
          name={plainRank(listing.product.rank)}
        />
        {skins !== undefined && (
          <span className="plate-account-count">
            <PlateAmount amount={String(skins)} unit="skins" />
          </span>
        )}
      </span>
    </TilePlate>
  );
}
