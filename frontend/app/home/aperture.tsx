import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";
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
export function Aperture({ stage, name }: { stage: Stage; name: string }) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  const { art } = stage;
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
  const file = (size: 480 | 960, type: "avif" | "webp") =>
    `/artwork/portal/${art}-${String(size)}.${type}`;
  const sizes = "(min-width: 1024px) 480px, 100vw";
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
          srcSet={`${file(480, "avif")} 480w, ${file(960, "avif")} 960w`}
          sizes={sizes}
        />
        <img
          src={file(480, "webp")}
          srcSet={`${file(480, "webp")} 480w, ${file(960, "webp")} 960w`}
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
