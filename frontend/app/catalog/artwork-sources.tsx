import { builtInGame } from "./artwork";

/**
 * Modern formats for the bundled game artwork (DESIGN §11.3: the delivered
 * hero stays under 180 KB). AVIF, then WebP, before the original JPEG/PNG the
 * `<img>` keeps as its fallback. `hero` adds the 640 px phone rendition;
 * `card` serves only the 640 px one. Uploaded art returns nothing: the
 * Aperture's own renditions cover it.
 */
export function GameArtSources({
  source,
  variant,
}: {
  source: string;
  variant: "hero" | "card" | "phone";
}) {
  const game = builtInGame(source);
  if (!game) return null;
  const base = `/catalog-assets/game-${game.id}`;
  // PNG art carries an alpha channel; its AVIF encode shifted the colours,
  // so it is served as WebP (which keeps alpha) and the original only.
  const avif = game.extension !== "png";
  if (variant === "card")
    return (
      <>
        {avif && <source type="image/avif" srcSet={`${base}-640.avif`} />}
        <source type="image/webp" srcSet={`${base}-640.webp`} />
      </>
    );
  const phone = "(max-width: 767px)";
  if (variant === "phone")
    return (
      <>
        {avif && (
          <source media={phone} type="image/avif" srcSet={`${base}-640.avif`} />
        )}
        <source media={phone} type="image/webp" srcSet={`${base}-640.webp`} />
        <source media={phone} srcSet={`${base}-640.${game.extension}`} />
      </>
    );
  return (
    <>
      {avif && (
        <source media={phone} type="image/avif" srcSet={`${base}-640.avif`} />
      )}
      <source media={phone} type="image/webp" srcSet={`${base}-640.webp`} />
      <source media={phone} srcSet={`${base}-640.${game.extension}`} />
      {avif && <source type="image/avif" srcSet={`${base}-1536.avif`} />}
      <source type="image/webp" srcSet={`${base}-1536.webp`} />
    </>
  );
}
