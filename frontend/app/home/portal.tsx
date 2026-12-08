import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";

/**
 * P-4 (owner-adopted): one portal on `/`. It is the face of the P-1 pair's
 * floating plate (owner, 5 December 2026): the picture lies behind the
 * glass, under four light layers that home.css draws (the discs' shadows,
 * the lip's shadow, the glare, and the sweep tools/tool-mobile-legends.tsx plays when a
 * rank is chosen). Decorative (the h1 carries the meaning), eager and a
 * fixed box so nothing shifts. A file that fails leaves the --surface-2
 * fill, the rim and the light. No scroll link, no WebGL.
 *
 * The picture (owner-supplied, 4 December 2026) puts misted steps under
 * the Now disc and a gateway behind the Goal disc. It is the top square of
 * docs/brand/playora/battleground-2026-12-04/battleground-v3-1920x2400.png,
 * graded to the page's green (DESIGN.md §15.10).
 */
const plate = { name: "mlbb-climb" } as { name: string } | null;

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
  // Below 1024 the plate is at most 208 px: 160px keeps a 3× phone and a
  // 2× tablet on the 480 file.
  const sizes = "(min-width: 1280px) 480px, (min-width: 1024px) 360px, 160px";
  return (
    <div
      className="home-portal"
      // The climb is PLAYORA's own picture, so RTL mirrors it (#374).
      data-climb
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
          width={960}
          height={960}
          loading="eager"
          fetchPriority="low"
          decoding="async"
          ref={settled}
          onError={fail}
        />
      </picture>
      <span className="home-float-shade" />
      <span className="home-float-reveal" />
      <span className="home-float-glare" />
      <span className="home-float-sweep" />
    </div>
  );
}
