import { useI18n } from "../i18n/provider";
import { LoadingImage } from "../ui/loading-image";
import { useCallback, useState, type ReactNode } from "react";
import { useImageFailureRef } from "../ui/image-failure";
import { ServiceIcon } from "../ui/service-icon";
import { MediaGlyph } from "../media/glyph";
import { MediaViewer, useMediaViewer, type ViewerItem } from "../media/viewer";
import { formatDuration, type PublicVideo } from "../media/video-model";
import { mediaURL, useMediaOrigin } from "../media/origin";
import "./marketplace.css";
export function AccountImagePlaceholder({
  game,
  message = "No account screenshot",
}: {
  game?: string;
  message?: string;
}) {
  return (
    <div className="account-image-placeholder">
      <span className="account-placeholder-icon">
        <ServiceIcon kind="accounts" />
      </span>
      {game && <strong>{game}</strong>}
      <span>{message}</span>
    </div>
  );
}
export function AccountImage({
  src,
  title,
  onFail,
  eager = false,
}: {
  src: string;
  title: string;
  /** In view when the page opens, so it must not wait for lazy loading. */
  eager?: boolean | undefined;
  /**
   * Round 7 (R-070): a screenshot that fails is, for the visitor, a listing
   * without one. With `onFail` the owner replaces it (the typographic card,
   * or the next screenshot); without it a quiet placeholder stands in.
   */
  onFail?: (() => void) | undefined;
}) {
  const { t } = useI18n("resale");
  const [failed, setFailed] = useState<string | null>(null);
  const fail = useCallback(() => {
    setFailed(src);
    onFail?.();
  }, [src, onFail]);
  // Also when it failed before hydration (no error event).
  const failedRef = useImageFailureRef(fail);
  return failed === src && !onFail ? (
    <AccountImagePlaceholder
      message={t("gallery.imageUnavailable", {
        defaultValue: "Image unavailable",
      })}
    />
  ) : (
    <LoadingImage
      frame
      key={src}
      ref={failedRef}
      src={src}
      alt={title}
      width={720}
      height={480}
      loading={eager ? "eager" : "lazy"}
      onError={fail}
    />
  );
}

/** Gallery video: a public stream or a private staff grant with renewal. */
export type GalleryVideo = Pick<PublicVideo, "url" | "duration_ms"> & {
  renew?: (() => Promise<string>) | undefined;
};

/**
 * Detail pictures: with a card-only thumbnail (`thumbnail`), images[0] is
 * shown only when there are no other pictures (UX §4.2/§5.2).
 */
export function galleryPictures(images: readonly string[], thumbnail = false) {
  return thumbnail && images.length > 1 ? images.slice(1) : [...images];
}

/** What every account gallery shares: its pictures that load, and the viewer. */
export function useAccountMedia({
  images,
  title,
  thumbnail = false,
  video,
}: {
  images: readonly string[];
  title: string;
  thumbnail?: boolean | undefined;
  video?: GalleryVideo | undefined;
}) {
  const { t } = useI18n("resale");
  // A screenshot that fails (its picture or its thumbnail) leaves the
  // gallery: no frame, label, thumbnail or viewer item for it.
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const markFailed = useCallback((image: string) => {
    setFailed((prior) =>
      prior.has(image) ? prior : new Set(prior).add(image),
    );
  }, []);
  const viewer = useMediaViewer();
  const media = useMediaOrigin();
  const pictures = galleryPictures(images, thumbnail).filter(
    (image) => !failed.has(image),
  );
  const items: ViewerItem[] = [
    ...pictures.map((image, i): ViewerItem => ({
      kind: "image",
      src: image,
      alt: t("gallery.picture", {
        defaultValue: "{{title}} — picture {{value}}",
        title: title,
        value: String(i + 1),
      }),
    })),
    ...(video
      ? [
          {
            kind: "video",
            src: mediaURL(video.url, media),
            alt: t("gallery.video2", {
              defaultValue: "{{title}} — video",
              title: title,
            }),
            durationMs: video.duration_ms || undefined,
            renew: video.renew,
          } satisfies ViewerItem,
        ]
      : []),
  ];
  return { pictures, items, viewer, markFailed };
}

export default function AccountGallery({
  images,
  title,
  thumbnail = false,
  video,
  fallback,
}: {
  images: string[];
  title: string;
  thumbnail?: boolean | undefined;
  video?: GalleryVideo | undefined;
  /**
   * Round 7 (R-070): shown when no screenshot loads and there is no video,
   * so a failed screenshot reads as a listing without one (the typographic
   * card), never a "P" frame labelled "Reviewed screenshot".
   */
  fallback?: ReactNode;
}) {
  const { t } = useI18n("resale");
  const [index, setIndex] = useState(0);
  const { pictures, items, viewer, markFailed } = useAccountMedia({
    images,
    title,
    thumbnail,
    video,
  });
  const count = pictures.length + (video ? 1 : 0);
  if (!count && fallback !== undefined) return <>{fallback}</>;
  if (!count)
    return (
      <div className="account-gallery-empty">
        <AccountImagePlaceholder
          message={t("gallery.noScreenshotsProvided", {
            defaultValue: "No screenshots provided",
          })}
        />
        <p>
          {t("gallery.useTheAccountDetailsBelowOrAsk", {
            defaultValue:
              "Use the account details below, or ask support for more information.",
          })}
        </p>
      </div>
    );
  const activeIndex = Math.min(index, count - 1);
  const src = pictures.at(activeIndex);
  const duration = video?.duration_ms ? formatDuration(video.duration_ms) : "";
  return (
    <section
      className="account-gallery"
      aria-label={t("gallery.accountScreenshots", {
        defaultValue: "Account screenshots",
      })}
    >
      {/* The cover sits in the card aperture (DESIGN §5.5, 04 §7.2). */}
      <figure className="account-gallery-cover">
        {src ? (
          <div className="account-gallery-picture">
            <AccountImage
              key={src}
              src={src}
              title={t("gallery.reviewedView", {
                defaultValue: "{{title}} — reviewed view {{value}}",
                title: title,
                value: String(activeIndex + 1),
              })}
              onFail={() => {
                markFailed(src);
              }}
            />
            {/* An overlay button keeps the image (and its failure frame) out of the button content. */}
            <button
              type="button"
              className="account-gallery-open"
              aria-label={t("gallery.openPictureInViewer", {
                defaultValue: "Open picture {{value}} in viewer",
                value: String(activeIndex + 1),
              })}
              aria-haspopup="dialog"
              onClick={(event) => {
                viewer.open(activeIndex, { opener: event.currentTarget });
              }}
            />
          </div>
        ) : (
          <div className="account-gallery-video">
            <button
              type="button"
              className="account-gallery-play"
              aria-label={t("gallery.playVideo", {
                defaultValue: "Play video",
              })}
              aria-haspopup="dialog"
              onClick={(event) => {
                viewer.open(activeIndex, {
                  autoplay: true,
                  opener: event.currentTarget,
                });
              }}
            >
              <MediaGlyph kind="play" />
            </button>
            {duration && (
              <span className="account-gallery-duration">{duration}</span>
            )}
          </div>
        )}
        <figcaption>
          {src
            ? t("gallery.reviewedScreenshotOf", {
                defaultValue: "Reviewed screenshot {{value}} of {{value1}}",
                value: String(activeIndex + 1),
                value1: String(count),
              })
            : duration
              ? t("gallery.videoDuration", {
                  defaultValue: "Video · {{duration}}",
                  duration,
                })
              : t("gallery.video", { defaultValue: "Video" })}
        </figcaption>
      </figure>
      <div className="gallery-controls">
        <div
          role="group"
          aria-label={t("gallery.chooseScreenshot", {
            defaultValue: "Choose screenshot",
          })}
          className="gallery-thumbnails"
        >
          {pictures.map((image, i) => (
            <button
              type="button"
              key={image}
              aria-label={t("gallery.viewScreenshot", {
                defaultValue: "View screenshot {{value}}",
                value: String(i + 1),
              })}
              aria-pressed={i === activeIndex}
              onClick={() => {
                setIndex(i);
              }}
            >
              {/* A failed thumbnail takes its screenshot out of the gallery,
                  also when it failed before hydration (no error event). */}
              <img
                ref={(element) => {
                  if (element?.complete && element.naturalWidth === 0)
                    markFailed(image);
                }}
                src={image}
                alt=""
                width={96}
                height={64}
                loading="lazy"
                decoding="async"
                onError={() => {
                  markFailed(image);
                }}
              />
            </button>
          ))}
          {video && (
            <button
              type="button"
              className="gallery-video-button"
              aria-label={t("gallery.video", { defaultValue: "Video" })}
              aria-pressed={activeIndex === pictures.length}
              onClick={() => {
                setIndex(pictures.length);
              }}
            >
              <MediaGlyph kind="play" />
              <span aria-hidden="true">
                {t("gallery.video", { defaultValue: "Video" })}
              </span>
            </button>
          )}
        </div>
        <button
          className="btn"
          data-variant="quiet"
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => {
            viewer.open(activeIndex, { opener: event.currentTarget });
          }}
        >
          {t("gallery.viewFullScreen", { defaultValue: "View full screen" })}
        </button>
      </div>
      <MediaViewer
        {...viewer.props}
        items={items}
        label={t("gallery.accountMedia", { defaultValue: "Account media" })}
      />
    </section>
  );
}
