import { LoadingImage } from "../ui/loading-image";
import type { IntroductionKind } from "./introductions";

// Content-hashed build copies (byte-identical to public/artwork/service-scenes,
// which stays for existing links) are cached as immutable, so a reload makes
// no request for them.
const renditions = import.meta.glob<string>("./scenes/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
function scene(kind: IntroductionKind, width: 128 | 480 | 800 | 1200) {
  const url: string | undefined =
    renditions[`./scenes/${kind}-v1-${String(width)}.webp`];
  // The public original is the same image (see build-image-copies.test).
  return url ?? `/artwork/service-scenes/${kind}-v1-${String(width)}.webp`;
}

/** Decorative scenes accompany the selected service's equivalent written copy. */
export function ServiceArtwork({
  kind,
  className = "service-scene",
  peek = false,
}: {
  kind: IntroductionKind;
  className?: string;
  peek?: boolean;
}) {
  return (
    <LoadingImage
      key={kind}
      frame
      className={className}
      src={scene(kind, peek ? 128 : 800)}
      srcSet={
        peek
          ? undefined
          : `${scene(kind, 480)} 480w, ${scene(kind, 800)} 800w, ${scene(kind, 1200)} 1200w`
      }
      sizes={
        peek
          ? "64px"
          : "(max-width: 650px) calc(100vw - 32px), (max-width: 1000px) calc(100vw - 140px), 1120px"
      }
      width={1200}
      height={750}
      alt=""
      loading="lazy"
      decoding="async"
    />
  );
}
