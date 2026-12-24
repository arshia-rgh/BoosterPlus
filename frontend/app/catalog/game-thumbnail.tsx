import { preload } from "react-dom";
import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";
import { approvedArt } from "./game-art";
import "./game-thumbnail.css";

/**
 * The game's 16:9 kit thumbnail (#374; asset 3 for Mobile Legends), as AVIF
 * and WebP density sets, only while its art is approved. Without one the
 * game shows its name alone. The older `game-mlbb-*` art stays on disk.
 */
export function gameThumbnail(slug: string, approved: boolean | undefined) {
  const art = approvedArt(slug, approved);
  if (!art?.thumbnail) return;
  const { name } = art;
  const file = (size: "160x90" | "320x180", type: "avif" | "webp") =>
    `/artwork/game-thumbs/${name}-thumb-${size}.${type}`;
  return {
    src: file("160x90", "webp"),
    avif: `${file("160x90", "avif")} 1x, ${file("320x180", "avif")} 2x`,
    webp: `${file("160x90", "webp")} 1x, ${file("320x180", "webp")} 2x`,
  };
}

/**
 * The thumbnail at most 160 × 90 beside a game's name (R-037, R-039),
 * decorative because the name is right there. A file that fails to load
 * leaves the name standing alone.
 */
export function GameThumbnail({
  slug,
  approved,
  className = "game-thumbnail",
}: {
  slug: string;
  approved: boolean | undefined;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  const thumbnail = gameThumbnail(slug, approved);
  if (!thumbnail || failed) return null;
  return (
    <span className={className} aria-hidden="true">
      <picture>
        <source type="image/avif" srcSet={thumbnail.avif} />
        <img
          src={thumbnail.src}
          srcSet={thumbnail.webp}
          alt=""
          width={160}
          height={90}
          decoding="async"
          ref={settled}
          onError={fail}
        />
      </picture>
    </span>
  );
}

/**
 * P-5 (owner-adopted): a game with approved kit art (#374) shows it once on its
 * hub, as a 21:9 aperture beside the h1 from 1024 and above it below. Its
 * masters and crops are recorded in game-art-masters.json, outside the
 * build. Decorative: the h1 names
 * the game. A file that fails to load reports it, so the header falls back
 * to its shipped layout with no empty box.
 */
// AE13: content-hashed build files, cached as immutable, so a returning
// phone paints the banner (the hub's LCP) with no revalidation round trip.
const bannerFiles = import.meta.glob<string>("./banners/*.{avif,webp}", {
  eager: true,
  query: "?url",
  import: "default",
});

export function hasGameBanner(slug: string, approved: boolean | undefined) {
  return Boolean(approvedArt(slug, approved)?.banner);
}

/** The game's artwork for a tile up to 480 px wide: the 960 px banner file,
 * whose height still covers 16:9 at twice that; the thumbnail stops at 320. */
export function gameTilePicture(slug: string, approved: boolean | undefined) {
  const art = approvedArt(slug, approved);
  if (!art?.banner) return;
  const file = (type: "avif" | "webp") =>
    bannerFiles[`./banners/${art.name}-banner-960.${type}`] ?? "";
  return { avif: file("avif"), src: file("webp") };
}

export function GameBanner({
  slug,
  approved,
  onFail,
}: {
  slug: string;
  approved: boolean | undefined;
  onFail: () => void;
}) {
  const settled = useImageFailureRef(onFail);
  const art = approvedArt(slug, approved);
  if (!art?.banner) return null;
  const { name } = art;
  const file = (width: 640 | 960 | 1920, type: "avif" | "webp") =>
    bannerFiles[`./banners/${name}-banner-${String(width)}.${type}`] ?? "";
  const sizes = "(min-width: 1024px) 58vw, 100vw";
  // AE13: the banner is the hub's LCP, but in the body it is found after
  // every stylesheet and module preload, so on a slow phone its request
  // waits behind all of them. These head preloads (one file per width
  // range, the AVIF the <picture> picks) start it with the first requests.
  const high = {
    as: "image",
    type: "image/avif",
    fetchPriority: "high",
  } as const;
  preload(file(640, "avif"), { ...high, media: "(max-width: 767px)" });
  preload(file(960, "avif"), {
    ...high,
    media: "(min-width: 768px) and (max-width: 1023px)",
  });
  preload(file(1920, "avif"), {
    ...high,
    media: "(min-width: 1024px)",
    imageSrcSet: `${file(960, "avif")} 960w, ${file(1920, "avif")} 1920w`,
    imageSizes: "58vw",
  });
  return (
    <div className="game-hub-banner aperture" data-rim aria-hidden="true">
      <picture>
        {/* AE13: phones get the 640 w file and tablets the 960 w one, so
            a 3× phone never fetches the 1920 w file and the banner (its
            LCP) arrives early on a slow connection. */}
        <source
          media="(max-width: 767px)"
          type="image/avif"
          srcSet={file(640, "avif")}
        />
        <source media="(max-width: 767px)" srcSet={file(640, "webp")} />
        <source
          media="(max-width: 1023px)"
          type="image/avif"
          srcSet={file(960, "avif")}
        />
        <source media="(max-width: 1023px)" srcSet={file(960, "webp")} />
        <source
          type="image/avif"
          srcSet={`${file(960, "avif")} 960w, ${file(1920, "avif")} 1920w`}
          sizes={sizes}
        />
        <img
          src={file(960, "webp")}
          srcSet={`${file(960, "webp")} 960w, ${file(1920, "webp")} 1920w`}
          sizes={sizes}
          alt=""
          width={1920}
          height={823}
          decoding="async"
          fetchPriority="high"
          ref={settled}
          onError={onFail}
        />
      </picture>
    </div>
  );
}
