import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";

/**
 * P-4 (owner-adopted): one static portal on `/`, from 1024, holding the
 * owner-approved asset-3 plate (3b, the emblem-free background). It is the
 * P-1 pair's background; the pair stands in front of it. Decorative (the h1
 * carries the meaning), eager but low priority so the h1 stays the LCP, and
 * a fixed box so nothing shifts. A file that fails leaves the --surface-2
 * fill and the rim. No motion, no scroll link, no WebGL.
 *
 * Asset 3b (coordinator-confirmed, 26 November): the emblem-free asset-3
 * plate, a 1:1 crop on the middle lane, at 480 and 960 px.
 */
const plate = { name: "mlbb-plate" } as { name: string } | null;

/** A 1 × 1 transparent GIF: what a hidden portal "loads", with no request. */
const emptyImage =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

export function hasPortal() {
  return plate !== null;
}

export function HomePortal() {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  if (!plate) return null;
  const file = (size: 480 | 960, type: "avif" | "webp") =>
    `/artwork/portal/${plate.name}-${String(size)}.${type}`;
  const sizes = "(min-width: 1280px) 480px, 360px";
  return (
    <div
      className="home-portal"
      data-failed={failed || undefined}
      aria-hidden="true"
    >
      <picture>
        {/* AE1: the portal is hidden below 1024, so it fetches nothing
            there (the first matching source wins; data: is allowed). */}
        <source media="(max-width: 1023px)" srcSet={emptyImage} />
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
          width={960}
          height={960}
          loading="eager"
          fetchPriority="low"
          decoding="async"
          ref={settled}
          onError={fail}
        />
      </picture>
    </div>
  );
}
