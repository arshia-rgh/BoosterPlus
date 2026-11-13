import { LoadingImage } from "../ui/loading-image";
import "../ui/primitives/aperture.css";
import { ArtworkImage } from "../artwork/image";
import type { Release } from "./model";
import type { ServiceKind } from "./public-discovery";

// Content-hashed build copies (byte-identical to public/artwork/mlbb-services,
// which stays for catalog data and existing links) are cached as immutable.
const renditions = import.meta.glob<string>("./scenes/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});
function scene(kind: ServiceKind, width: 480 | 960) {
  const url: string | undefined =
    renditions[`./scenes/${kind}-v1-${String(width)}.jpg`];
  // The public original is the same image (see build-image-copies.test).
  return url ?? `/artwork/mlbb-services/${kind}-v1-${String(width)}.jpg`;
}

/**
 * A ServiceCard's aperture (DESIGN §5.5, §6.7): the one aperture style, with
 * game-specific approved artwork only; other games retain their own image.
 */
export function ServiceScene({
  release,
  kind,
}: {
  release: Release;
  kind: ServiceKind;
}) {
  const mlbb = release.slug === "mobile-legends";
  return (
    <div
      className="game-service-art aperture"
      data-size="card"
      aria-hidden="true"
    >
      {mlbb ? (
        <>
          <LoadingImage
            className="game-service-art-base"
            src={scene(kind, 480)}
            alt=""
            loading="lazy"
          />
          <LoadingImage
            className="game-service-art-scene"
            src={scene(kind, 960)}
            srcSet={`${scene(kind, 480)} 480w, ${scene(kind, 960)} 960w`}
            sizes="(max-width: 700px) calc(100vw - 32px), (max-width: 1440px) calc((100vw - 96px) / 2), 624px"
            width={960}
            height={640}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </>
      ) : release.configuration.asset ? (
        <ArtworkImage
          source={release.configuration.asset}
          placement="card"
          className="game-service-art-scene"
          alt=""
          loading="lazy"
        />
      ) : null}
    </div>
  );
}
