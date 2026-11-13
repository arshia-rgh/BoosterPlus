import "./aperture.css";
import { rendition, uploadedArtwork } from "../../artwork/model";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
  type ReactNode,
} from "react";

type Framing = {
  desktop_x: number;
  desktop_y: number;
  mobile_x: number;
  mobile_y: number;
};

/**
 * The aperture (DESIGN §5.5): game art lives only inside this frame. One
 * style: fine jade rim above the art, surface-2 ground while loading, the
 * PLAYORA O at 30% when the art fails. Focus comes from the published
 * framing through the generated classes in catalog/artwork-framing.css.
 */
export function Aperture({
  src,
  sources,
  alt = "",
  size = "card",
  framing,
  priority = false,
  width,
  height,
  className,
  children,
  transitionName,
}: {
  src: string;
  sources?: ReactNode;
  alt?: string;
  size?: "hero" | "card" | "thumb";
  framing?: Framing | undefined;
  priority?: boolean;
  width: number;
  height: number;
  className?: string;
  children?: ReactNode;
  /** Shared name for the portal passage view transition (§11.2). */
  transitionName?: string | undefined;
}) {
  const [failed, setFailed] = useState(false);
  const frame = useRef<HTMLElement>(null);
  // Portal passage (§11.2): the shared name is set through CSSOM after
  // hydration, never as an SSR inline style (CSP style-src 'self').
  useEffect(() => {
    const element = frame.current;
    if (!element || !transitionName) return;
    element.style.setProperty("view-transition-name", transitionName);
    return () => {
      element.style.removeProperty("view-transition-name");
    };
  }, [transitionName]);
  const imageRef = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);
  // Uploaded art is served through checked renditions (artwork/model).
  const uploaded = uploadedArtwork(src);
  const resolved = uploaded
    ? rendition(src, size === "hero" ? "wide" : "card", false)
    : src;
  const autoSources = uploaded ? (
    <source
      media="(max-width: 767px)"
      srcSet={rendition(src, size === "hero" ? "mobile" : "thumb", false)}
    />
  ) : null;
  const image: ImgHTMLAttributes<HTMLImageElement> = {
    src: resolved,
    alt,
    width,
    height,
    decoding: "async",
    loading: priority ? "eager" : "lazy",
    fetchPriority: priority ? "high" : "auto",
  };
  return (
    <figure
      ref={frame}
      className={className ? `aperture ${className}` : "aperture"}
      data-size={size}
      data-failed={failed || undefined}
      data-transition={transitionName}
      data-art-desktop-x={framing?.desktop_x}
      data-art-desktop-y={framing?.desktop_y}
      data-art-mobile-x={framing?.mobile_x}
      data-art-mobile-y={framing?.mobile_y}
    >
      {!failed && (
        <picture>
          {sources ?? autoSources}
          <img
            ref={imageRef}
            {...image}
            alt={alt}
            onError={() => {
              setFailed(true);
            }}
          />
        </picture>
      )}
      {children}
    </figure>
  );
}
