import { useCallback, useState } from "react";
import { useImageFailureRef } from "../ui/image-failure";
import type { Sources } from "./page-pictures";

/** A canvas picture: AVIF and WebP width sets, decorative (alt=""). */
export function BoardPicture({
  sources,
  sizes,
  width,
  height,
  priority,
  eager,
  className,
}: {
  sources: Sources;
  sizes: string;
  width: number;
  height: number;
  /** The page's LCP image: eager and high priority. */
  priority?: boolean;
  /** Above the fold but not the LCP image: eager, normal priority. */
  eager?: boolean;
  className?: string;
}) {
  // R-030: a file that failed, even before hydration, leaves its slot empty
  // (the plate, §5.5) instead of the browser's broken-image glyph.
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  if (failed) return null;
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={sources.avif} sizes={sizes} />
      <source type="image/webp" srcSet={sources.webp} sizes={sizes} />
      <img
        src={sources.src}
        alt=""
        width={width}
        height={height}
        decoding="async"
        loading={priority || eager ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        ref={settled}
        onError={fail}
      />
    </picture>
  );
}
