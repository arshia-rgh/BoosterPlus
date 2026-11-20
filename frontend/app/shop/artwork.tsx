import { useI18n } from "../i18n/provider";
import { RegionBadge } from "./region-badge";
import { ArtworkImage } from "../artwork/image";
import { validArtwork } from "../artwork/model";
import { useState } from "react";

/** Game key art shipped with the site (`/catalog-assets/game-…`). */
export function sharedGameArt(source: string) {
  return /^\/catalog-assets\/game-[a-z0-9-]+\.(?:avif|jpe?g|png|svg|webp)$/.test(
    source,
  );
}

/**
 * The amount an item's title leads with ("55 Diamonds · Global" → 55,
 * "Diamonds"); none when the title does not start with a quantity.
 */
export function itemAmount(title: string) {
  const match = /^(\d[\d,]*)\s+([^·]+?)\s*(?:·|$)/.exec(title.trim());
  return match?.[1] && match[2]
    ? { amount: match[1], unit: match[2] }
    : undefined;
}

/**
 * ShopItemCard art (DESIGN §6.7): an item that only has the game's shared
 * key art shows its amount on --surface-2 instead ("55" + "Diamonds"), so
 * the list is not the same picture repeated; without an amount, the O.
 */
function AmountTile({ title }: { title: string }) {
  const value = itemAmount(title);
  return value ? (
    <div className="shop-amount-tile" aria-hidden="true">
      <strong>{value.amount}</strong>
      <span>{value.unit}</span>
    </div>
  ) : (
    <div className="card-art-fallback" aria-hidden="true" />
  );
}

/** One bounded, failure-safe media presentation for released items and private previews. */
export default function ShopArtwork({
  source,
  alt,
  lazy = false,
  placement = "content",
  className = "",
  regions,
  amountTile,
}: {
  source: string;
  alt: string;
  lazy?: boolean;
  placement?: "card" | "content" | "complete";
  className?: string;
  regions?: string[];
  /** On a card: the item title, used when the art is the shared game art. */
  amountTile?: string;
}) {
  const { t } = useI18n("ui");
  const [failed, setFailed] = useState<string | null>(null);
  const content =
    amountTile !== undefined &&
    (sharedGameArt(source) || !validArtwork(source)) ? (
      <AmountTile title={amountTile} />
    ) : !validArtwork(source) || failed === source ? (
      <div
        className={`shop-artwork shop-artwork-unavailable ${className}`}
        data-placement={placement}
        role="img"
        aria-label={
          alt
            ? t("loadingImage.unavailableAlt", {
                defaultValue: "{{alt}} \u2014 artwork unavailable",
                alt: alt,
              })
            : t("loadingImage.artworkUnavailable", {
                defaultValue: "Artwork unavailable",
              })
        }
      >
        {t("loadingImage.artworkUnavailable", {
          defaultValue: "Artwork unavailable",
        })}
      </div>
    ) : (
      <ArtworkImage
        className={`shop-artwork ${className}`}
        source={source}
        loadingFrame
        placement={placement}
        data-placement={placement}
        alt={alt}
        width="640"
        height="400"
        loading={lazy ? "lazy" : "eager"}
        onError={() => {
          setFailed(source);
        }}
      />
    );
  return regions ? (
    <div className="shop-artwork-frame" data-placement={placement}>
      {content}
      <RegionBadge values={regions} />
    </div>
  ) : (
    content
  );
}
