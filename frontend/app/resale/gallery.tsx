import { useI18n } from "../i18n/provider";
import { LoadingImage } from "../ui/loading-image";
import { useState } from "react";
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
export function AccountImage({ src, title }: { src: string; title: string }) {
  const { t } = useI18n("resale");
  const [failed, setFailed] = useState<string | null>(null);
  return failed === src ? (
    <AccountImagePlaceholder
      message={t("gallery.imageUnavailable", {
        defaultValue: "Image unavailable",
      })}
    />
  ) : (
    <LoadingImage
      frame
      key={src}
      src={src}
      alt={title}
      width={720}
      height={480}
      loading="lazy"
      onError={() => {
        setFailed(src);
      }}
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

export default function AccountGallery({
  images,
  title,
  thumbnail = false,
  video,
}: {
  images: string[];
  title: string;
  thumbnail?: boolean | undefined;
  video?: GalleryVideo | undefined;
}) {
  const { t } = useI18n("resale");
  const [index, setIndex] = useState(0);
  const [brokenThumbs, setBrokenThumbs] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const markBroken = (image: string) => {
    setBrokenThumbs((prior) =>
      prior.has(image) ? prior : new Set(prior).add(image),
    );
  };
  const viewer = useMediaViewer();
  const media = useMediaOrigin();
  const pictures = galleryPictures(images, thumbnail);
  const count = pictures.length + (video ? 1 : 0);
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
              {/* A failed thumbnail shows the PLAYORA O on --surface-2 (§5.5),
                  also when it failed before hydration (no error event). */}
              {brokenThumbs.has(image) ? (
                <span
                  className="gallery-thumbnail-fallback"
                  aria-hidden="true"
                />
              ) : (
                <img
                  ref={(element) => {
                    if (element?.complete && element.naturalWidth === 0)
                      markBroken(image);
                  }}
                  src={image}
                  alt=""
                  width={96}
                  height={64}
                  loading="lazy"
                  decoding="async"
                  onError={() => {
                    markBroken(image);
                  }}
                />
              )}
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
