import { LoadingImage } from "../ui/loading-image";
import { type ComponentProps } from "react";
import { useInRouterContext, useLocation } from "../portal-router";
import { rendition, uploadedArtwork } from "./model";
import "./artwork.css";
/** Bundled paths retain their exact rendering; uploads use finite checked derivatives. */
type Props = Omit<ComponentProps<"img">, "src" | "srcSet"> & {
  source: string;
  loadingFrame?: boolean;
  placement?: "hero" | "card" | "content" | "complete" | "background" | "lead";
};
export function ArtworkImage(props: Props) {
  const inRouter = useInRouterContext();
  return inRouter ? (
    <RoutedArtwork {...props} />
  ) : (
    <RenderedArtwork {...props} preview={false} />
  );
}
function RoutedArtwork(props: Props) {
  const { pathname } = useLocation();
  return (
    <RenderedArtwork {...props} preview={pathname.startsWith("/admin/")} />
  );
}
function RenderedArtwork({
  source,
  placement = "content",
  preview,
  loadingFrame = placement === "content",
  alt = "",
  ...props
}: Props & { preview: boolean }) {
  if (!uploadedArtwork(source))
    return (
      <LoadingImage
        frame={loadingFrame}
        key={source}
        {...props}
        alt={alt}
        src={source}
      />
    );
  const main =
    placement === "card"
      ? "card"
      : placement === "complete"
        ? "full"
        : placement === "lead"
          ? "full-small"
          : placement === "background"
            ? "wide-small"
            : "wide";
  return (
    <LoadingImage
      frame={loadingFrame}
      key={rendition(source, main, preview)}
      {...props}
      alt={alt}
      src={rendition(source, main, preview)}
      sources={
        <>
          {placement === "hero" && (
            <>
              <source
                media="(max-width: 600px) and (max-resolution: 1.49dppx)"
                srcSet={rendition(source, "mobile-small", preview)}
              />
              <source
                media="(max-width: 600px)"
                srcSet={rendition(source, "mobile", preview)}
              />
            </>
          )}
          {placement === "card" ? (
            <source
              media="(max-width: 380px) and (max-resolution: 1.49dppx)"
              srcSet={rendition(source, "thumb", preview)}
            />
          ) : placement === "lead" ? (
            // The news lead (#115): the uncropped upload, 1024 px unless a
            // dense screen needs the 2048 px file (measured up to 645 KB);
            // 867 px is 8 of 12 tracks at --wrap-max.
            <source
              sizes={
                props.sizes ??
                "(min-width: 1440px) 867px, (min-width: 1024px) 66vw, 100vw"
              }
              srcSet={`${rendition(source, "full-small", preview)} 1024w, ${rendition(source, "full", preview)} 2048w`}
            />
          ) : placement === "complete" ? (
            <source
              media="(max-width: 800px)"
              srcSet={rendition(source, "full-small", preview)}
            />
          ) : (
            <source
              media="(max-width: 800px)"
              srcSet={rendition(source, "wide-small", preview)}
            />
          )}
        </>
      }
    />
  );
}
