import { useI18n } from "../i18n/provider";
import { RegionBadge } from "./region-badge";
import { useImageFailureRef } from "../ui/image-failure";
import { ArtworkImage } from "../artwork/image";
import { validArtwork } from "../artwork/model";
import { useState } from "react";
import { PlateAmount, PlateName, TilePlate } from "../ui/tile-plate";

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
 * Asset 2 (19 November 2026): original item pictures in
 * `/artwork/shop-items/`, used only when an item has no artwork of its own.
 * Diamond packs pick a tier by the amount in their title; the weekly pass
 * and the bundles have one picture each. Anything else keeps its fallback.
 */
export type ItemPicture =
  | "diamonds-tier1"
  | "diamonds-tier2"
  | "diamonds-tier3"
  | "diamonds-tier4"
  | "pass-weekly"
  | "bundle";

/** The item picture a title names, if any (the title only, never the price). */
export function itemPicture(title: string): ItemPicture | undefined {
  const words = title.trim().toLowerCase();
  if (/\bweekly\b.*\bpass\b/.test(words)) return "pass-weekly";
  if (/\bbundle\b/.test(words)) return "bundle";
  const value = itemAmount(title);
  if (value?.unit.trim().toLowerCase() !== "diamonds") return;
  const amount = Number(value.amount.replaceAll(",", ""));
  if (!Number.isFinite(amount) || amount <= 0) return;
  if (amount < 100) return "diamonds-tier1";
  if (amount < 500) return "diamonds-tier2";
  if (amount < 2000) return "diamonds-tier3";
  return "diamonds-tier4";
}

function ItemPictureImage({
  picture,
  alt,
  lazy,
  placement,
  className,
  onError,
  priority = false,
}: {
  picture: ItemPicture;
  alt: string;
  lazy: boolean;
  placement: "card" | "content" | "complete" | "tile";
  className: string;
  onError: () => void;
  /** The page's LCP image (the product page's picture). */
  priority?: boolean;
}) {
  const settled = useImageFailureRef(onError);
  const path = (size: 480 | 960, type: "avif" | "webp") =>
    `/artwork/shop-items/${picture}-${String(size)}.${type}`;
  // On a card the cut-out is drawn at about 62% of the plate (§6.7); a
  // shop tile (canvas Shop) fills its 4:3 box less 14 px; the product page's
  // square is at most about 37rem wide.
  const sizes =
    placement === "card"
      ? "(min-width: 1024px) 12rem, (min-width: 768px) 13rem, 60vw"
      : placement === "tile"
        ? "(min-width: 1440px) 18rem, (min-width: 768px) 22vw, 45vw"
        : "(min-width: 1024px) 37rem, 100vw";
  return (
    <picture>
      <source
        type="image/avif"
        srcSet={`${path(480, "avif")} 480w, ${path(960, "avif")} 960w`}
        sizes={sizes}
      />
      <img
        className={`shop-artwork shop-item-picture ${className}`}
        data-placement={placement}
        data-picture={picture}
        src={path(480, "webp")}
        srcSet={`${path(480, "webp")} 480w, ${path(960, "webp")} 960w`}
        sizes={sizes}
        alt={alt}
        width="640"
        height="400"
        loading={lazy ? "lazy" : "eager"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        ref={settled}
        onError={onError}
      />
    </picture>
  );
}

/**
 * ShopItemCard art (DESIGN §6.7, R-066): an item that only has the game's
 * shared key art shows its amount on --surface-2 instead ("55" + "Diamonds"),
 * so the list is not the same picture repeated. Without an amount it shows
 * the item's name in type, never the "P" mark.
 */
function AmountTile({ title }: { title: string }) {
  const value = itemAmount(title);
  const name = title.split("·")[0]?.trim() || title;
  return value ? (
    <div className="shop-amount-tile" aria-hidden="true">
      <strong>{value.amount}</strong>
      <span>{value.unit}</span>
    </div>
  ) : (
    // Drawn from the attribute (CSS content): decorative, so the item's
    // name is not repeated as page text beside its own title.
    <div className="shop-amount-tile" data-name={name} aria-hidden="true" />
  );
}

/** One bounded, failure-safe media presentation for released items and private previews. */
export default function ShopArtwork({
  source,
  alt,
  lazy = false,
  priority = false,
  placement = "content",
  className = "",
  regions,
  amountTile,
}: {
  source: string;
  alt: string;
  lazy?: boolean;
  /** The page's largest image (its LCP): fetched first. */
  priority?: boolean;
  placement?: "card" | "content" | "complete";
  className?: string;
  regions?: string[];
  /** On a card: the item title, used when the art is the shared game art. */
  amountTile?: string;
}) {
  const { t } = useI18n("ui");
  const [failed, setFailed] = useState<string | null>(null);
  const noOwnArt =
    amountTile !== undefined &&
    (sharedGameArt(source) || !validArtwork(source));
  // Diamond-pack cards keep the typed amount (R-066); passes and bundles,
  // and every item on its own page, show the item picture.
  const picture = noOwnArt ? itemPicture(amountTile) : undefined;
  const pictured =
    picture &&
    (placement !== "card" || !picture.startsWith("diamonds-")) &&
    failed !== `picture:${picture}`
      ? picture
      : undefined;
  const unavailable = t("loadingImage.artworkUnavailable", {
    defaultValue: "Artwork unavailable",
  });
  const content = pictured ? (
    // Decorative: the item's title names it beside the picture, and the
    // shared art's alt text describes the game, not this picture.
    <ItemPictureImage
      picture={pictured}
      alt=""
      lazy={lazy}
      placement={placement}
      className={className}
      onError={() => {
        setFailed(`picture:${pictured}`);
      }}
    />
  ) : noOwnArt ? (
    <AmountTile title={amountTile} />
  ) : !validArtwork(source) || failed === source ? (
    <div
      className={`shop-artwork shop-artwork-unavailable ${className}`}
      data-placement={placement}
      role="img"
      aria-label={
        alt
          ? t("loadingImage.unavailableAlt", {
              defaultValue: "{{alt}} — artwork unavailable",
              alt: alt,
            })
          : unavailable
      }
    >
      {unavailable}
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
      {...(priority ? { fetchPriority: "high" as const } : {})}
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

/**
 * P-2: a shop item's card plate. Diamond packs (and any title that leads
 * with an amount) show the numeral; passes, memberships and bundles show
 * the item's name, a bundle with its amount above. The region marker sits
 * top left and the kind glyph top right. Owner, 29 November 2026: the
 * item's asset-2 picture sits in the plate behind that copy (the amount
 * stays the largest text on the card); without one the plate is type only.
 */
/** A shop item's kind and plate glyph, from its title. */
export function shopKind(title: string) {
  const words = title.toLowerCase();
  const kind = /\bbundle\b/.test(words)
    ? "bundle"
    : /\bmember(?:ship)?\b/.test(words)
      ? "membership"
      : /\bpass\b/.test(words)
        ? "pass"
        : itemAmount(title)
          ? "amount"
          : "other";
  const glyph =
    kind === "bundle"
      ? "package"
      : kind === "membership"
        ? "identification-badge"
        : kind === "pass"
          ? "ticket"
          : kind === "amount"
            ? "coins"
            : "package";
  return { kind, glyph } as const;
}

export function ShopPlate({
  title,
  regions,
  unavailable,
}: {
  title: string;
  regions: string[];
  unavailable: boolean;
}) {
  const value = itemAmount(title);
  const name = title.split("·")[0]?.trim() || title;
  const { kind, glyph } = shopKind(title);
  const [failed, setFailed] = useState(false);
  const picture = failed ? undefined : itemPicture(title);
  return (
    <TilePlate
      glyph={glyph}
      marker={<RegionBadge values={regions} />}
      align={kind === "amount" && !picture ? "center" : "end"}
      unavailable={unavailable}
      art={
        picture && (
          // Decorative: the title under the plate names the item.
          <ItemPictureImage
            picture={picture}
            alt=""
            lazy
            placement="card"
            className="tile-plate-picture"
            onError={() => {
              setFailed(true);
            }}
          />
        )
      }
    >
      {kind === "amount" && value ? (
        <PlateAmount amount={value.amount} unit={value.unit} />
      ) : (
        <PlateName
          name={name}
          amount={kind === "bundle" ? value?.amount : undefined}
        />
      )}
    </TilePlate>
  );
}

/**
 * A shop item's picture as the canvas Shop and ShopProduct boards draw it:
 * the item's cut-out (asset 2) on the game's glow when its title names one,
 * else the item's own artwork. Decorative: the title beside it names it.
 */
export function ShopItemArt({
  title,
  source,
  alt,
  placement,
  lazy = false,
  priority = false,
}: {
  title: string;
  source: string;
  alt: string;
  placement: "tile" | "content";
  lazy?: boolean;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  // The item's own art wins; the cut-out stands in only for the shared
  // game art or no art at all (as before card #561).
  const ownArt = validArtwork(source) && !sharedGameArt(source);
  const picture = failed || ownArt ? undefined : itemPicture(title);
  return picture ? (
    <ItemPictureImage
      picture={picture}
      alt=""
      lazy={lazy}
      priority={priority}
      placement={placement}
      className="shop-item-cutout"
      onError={() => {
        setFailed(true);
      }}
    />
  ) : (
    <ShopArtwork
      source={source}
      alt={alt}
      lazy={lazy}
      priority={priority}
      placement={placement === "tile" ? "card" : "content"}
      className="shop-item-own-art"
      // R-066: shared or missing art shows the typed amount, never a blank.
      {...(ownArt ? {} : { amountTile: title })}
    />
  );
}
