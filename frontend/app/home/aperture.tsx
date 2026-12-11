import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";
import { gameArtKit } from "../catalog/game-art";
import type { Stage } from "./stage";

/** FINAL.md §2.6: three name lengths, three face sizes (home.css). */
function faceLength(name: string) {
  return name.length <= 6 ? "short" : name.length <= 12 ? "medium" : "long";
}

/**
 * A game's aperture on the homepage (card #456, FINAL-r2 §2.1): its own
 * proportion (`data-shape`), with the jade rim around approved art. With no
 * approved art it shows the typographic face: the game's name as live text
 * on --surface-2, never mirrored. A picture that fails keeps the --surface-2
 * box. Static and decorative: the h1 names the game. The floating plate is
 * Mobile Legends' own (its tool draws it).
 */
export function Aperture({
  stage,
  name,
  approved,
}: {
  stage: Stage;
  name: string;
  /** The game's staff-set `art_approved` (card #374). */
  approved?: boolean | undefined;
}) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  // Card #464: a kit picture (a `portal` export in game-art.json) shows only
  // while staff approve the game's art; otherwise the face.
  const kit = [...gameArtKit.values()].some(
    (item) => item.portal && item.name === stage.art,
  );
  const art = kit && !approved ? null : stage.art;
  const eager = stage.aperturePlacement === "in-hero";
  if (!art)
    return (
      <div
        className="home-aperture"
        data-shape={stage.aperture}
        data-face={faceLength(name)}
        aria-hidden="true"
      >
        <span lang="en" dir="ltr">
          {name}
        </span>
      </div>
    );
  // League of Legends' 16:9 picture spans grid columns 1–8 (867 px at most,
  // 61vw from 1024, the page width less its gutters below): 960 and 1920
  // widths (card #462). Card #465: World of Warcraft's 3.5:1 panorama shows
  // 800 px wide from 1024 (150% of its 21:9 window), so its shape has its own
  // two files. Card #525: VALORANT's full-width 3:1 band (a 16:9 crop of
  // it, 1.69 times the box wide, on a phone) takes LoL's 960 and 1920. Every
  // other shape keeps the plate's 480 and 960.
  const band = stage.aperture === "band-3x1";
  const wide = stage.aperture === "wide-16x9" || band;
  const [small, large, shown] = wide
    ? [960, 1920, 0]
    : stage.aperture === "cinema-21x9"
      ? [800, 1600, 800]
      : [480, 960, 480];
  const file = (size: number, type: "avif" | "webp") =>
    `/artwork/portal/${art}-${String(size)}.${type}`;
  // The 9:16 picture is at most 310 px wide (200 below 1024): card #464.
  const sizes = band
    ? "(min-width: 1024px) min(100vw, 1312px), (min-width: 768px) 100vw, calc((100vw - 32px) * 1.69)"
    : wide
      ? "(min-width: 1024px) min(61vw, 867px), calc(100vw - 32px)"
      : stage.aperture === "tall-9x16"
        ? "(min-width: 1024px) 310px, 200px"
        : stage.aperture === "cinema-21x9"
          ? // Card #525: below 1024 the panorama is drawn 1.5 times its window.
            "(min-width: 1024px) 800px, calc(min(100vw - 32px, 640px) * 1.5)"
          : `(min-width: 1024px) ${String(shown)}px, 100vw`;
  return (
    <div
      className="home-aperture"
      data-shape={stage.aperture}
      data-art
      data-failed={failed || undefined}
      aria-hidden="true"
    >
      <picture>
        <source
          type="image/avif"
          srcSet={`${file(small, "avif")} ${String(small)}w, ${file(large, "avif")} ${String(large)}w`}
          sizes={sizes}
        />
        <img
          src={file(small, "webp")}
          srcSet={`${file(small, "webp")} ${String(small)}w, ${file(large, "webp")} ${String(large)}w`}
          sizes={sizes}
          alt=""
          loading={eager ? "eager" : "lazy"}
          fetchPriority="low"
          decoding="async"
          ref={settled}
          onError={fail}
        />
      </picture>
    </div>
  );
}
