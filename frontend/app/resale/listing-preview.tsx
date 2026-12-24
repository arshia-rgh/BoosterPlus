import { useI18n } from "../i18n/provider";
import { Button } from "../ui/primitives";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { post } from "../identity/api";
import { z } from "../validation";
import { ErrorNotice } from "../catalog/controls";
import { videoGrant } from "../media/download";
import AccountGallery, { type GalleryVideo } from "./gallery";
import { AccountCard, ProductTerms } from "./account-presentation";
import { hasListingMedia } from "./validation";
import type { PublicListing } from "./model";

/** Private staff artwork rendition; never public until a release references it. */
export function adminArtwork(
  id: string,
  variant: "wide" | "card" | "thumb" = "wide",
) {
  return `/api/v1/admin/artwork/${encodeURIComponent(id)}/${variant}`;
}

/**
 * Uses the same gallery/card presentation as customers. Staff artwork (listing
 * media and earlier PLAYORA uploads) loads through the admin artwork route;
 * earlier seller gallery images use short-lived staff grants.
 */
export default function ListingPreview({
  listing,
  artwork = false,
  videoDurationMs = 0,
}: {
  listing: PublicListing;
  /** The earlier media_ids are PLAYORA artwork ids, not seller media. */
  artwork?: boolean;
  videoDurationMs?: number;
}) {
  if (hasListingMedia(listing.product))
    return <MediaPreview listing={listing} durationMs={videoDurationMs} />;
  if (artwork) return <ArtworkPreview listing={listing} />;
  return <GrantPreview listing={listing} />;
}

function PreviewFrame({
  listing,
  cardImage,
  gallery,
  intro,
  children,
}: {
  listing: PublicListing;
  cardImage: string | undefined;
  gallery: ReactNode;
  intro: string;
  children?: ReactNode;
}) {
  const { t } = useI18n("resale");
  return (
    <section
      aria-label={t("listingPreview.privateStaffListingPreview", {
        defaultValue: "Private staff listing preview",
      })}
      className="listing-form"
    >
      <h3 className="staff-h4">
        {t("listingPreview.customerPreviewPrivateDraft", {
          defaultValue: "Customer preview · private draft",
        })}
      </h3>
      <p className="staff-small staff-muted">{intro}</p>
      {children}
      <div className="account-card-grid private-account-card-preview">
        <AccountCard
          listing={listing}
          heading="h4"
          preview
          previewImage={cardImage}
        />
      </div>
      <ProductTerms
        listing={listing}
        thumbnail={cardImage ?? ""}
        gallery={gallery}
      />
    </section>
  );
}

function MediaPreview({
  listing,
  durationMs,
}: {
  listing: PublicListing;
  durationMs: number;
}) {
  const { t } = useI18n("resale");
  const p = listing.product;
  const thumbnail = p.thumbnail_id ?? "";
  const videoID = p.video_id ?? "";
  const images = [thumbnail, ...(p.picture_ids ?? [])]
    .filter(Boolean)
    .map((id) => adminArtwork(id));
  const [grant, setGrant] = useState<{ id: string; url: string }>();
  const [error, setError] = useState<unknown>(null);
  const renew = useCallback(
    () => videoGrant(videoID, "preview", "admin"),
    [videoID],
  );
  useEffect(() => {
    if (!videoID) return;
    let active = true;
    renew()
      .then((url) => {
        if (active) setGrant({ id: videoID, url });
      })
      .catch((cause: unknown) => {
        if (active) setError(cause);
      });
    return () => {
      active = false;
    };
  }, [videoID, renew]);
  const video: GalleryVideo | undefined =
    grant?.id === videoID && videoID
      ? { url: grant.url, duration_ms: durationMs, renew }
      : undefined;
  const shown: PublicListing = {
    ...listing,
    images,
    thumbnail: !!thumbnail,
    ...(videoID
      ? {
          video: {
            url: video?.url ?? "",
            duration_ms: durationMs,
            width: 0,
            height: 0,
          },
        }
      : {}),
  };
  return (
    <PreviewFrame
      listing={shown}
      cardImage={thumbnail ? adminArtwork(thumbnail, "card") : undefined}
      intro={t("listingPreview.checkTheCardPicture", {
        defaultValue:
          "Check the card picture, picture order and video before publication. Loading this preview does not publish the listing.",
      })}
      gallery={
        <AccountGallery
          images={images}
          title={p.title}
          thumbnail={!!thumbnail}
          video={video}
        />
      }
    >
      <ErrorNotice error={error} />
      {videoID && !video && !error && (
        <p role="status">
          {t("listingPreview.loadingThePrivateVideoPreview", {
            defaultValue: "Loading the private video preview…",
          })}
        </p>
      )}
    </PreviewFrame>
  );
}

function ordered(listing: PublicListing) {
  const ids = listing.product.media_ids,
    cover = listing.product.cover_media_id ?? "";
  return cover && ids.includes(cover)
    ? [cover, ...ids.filter((id) => id !== cover)]
    : ids;
}

function ArtworkPreview({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const ids = ordered(listing);
  const cover = listing.product.cover_media_id ?? "";
  const images = ids.map((id) => adminArtwork(id));
  return (
    <PreviewFrame
      listing={{ ...listing, images }}
      cardImage={cover ? adminArtwork(cover, "card") : undefined}
      intro={t("listingPreview.reviewTheCoverAndGalleryOrderBefore", {
        defaultValue:
          "Review the cover and gallery order before publication. Loading this preview does not publish the listing.",
      })}
      gallery={<AccountGallery images={images} title={listing.product.title} />}
    >
      {!!ids.length && !cover && <MissingCover />}
    </PreviewFrame>
  );
}

function MissingCover() {
  const { t } = useI18n("resale");
  return (
    <p role="alert">
      {t("listingPreview.chooseAnAccountTitleImageBeforePublication", {
        defaultValue:
          "Choose an account title image before publication. The gallery below keeps its selected order.",
      })}
    </p>
  );
}

/** Earlier seller gallery images: private grants that expire after 45 seconds. */
function GrantPreview({ listing }: { listing: PublicListing }) {
  const { t } = useI18n("resale");
  const [images, setImages] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const gallery = useRef<HTMLDivElement>(null),
    loadButton = useRef<HTMLButtonElement>(null),
    restoreExpiredFocus = useRef(false);
  const ids = listing.product.media_ids,
    cover = listing.product.cover_media_id ?? "",
    sorted = ordered(listing);
  useEffect(() => {
    if (!images.length) {
      if (
        restoreExpiredFocus.current &&
        document.activeElement === document.body
      )
        loadButton.current?.focus();
      restoreExpiredFocus.current = false;
      return;
    }
    const timer = setTimeout(() => {
      restoreExpiredFocus.current = !!gallery.current?.contains(
        document.activeElement,
      );
      setImages([]);
    }, 45000);
    return () => {
      clearTimeout(timer);
    };
  }, [images]);
  async function load() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const grants = await Promise.all(
        sorted.map((id) =>
          post(
            `/admin/media/${id}/grant`,
            {},
            z.object({
              url: z.string().startsWith(`/api/v1/admin/media/${id}/content?`),
            }),
          ),
        ),
      );
      setImages(grants.map((grant) => grant.url));
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <PreviewFrame
      listing={{ ...listing, images }}
      cardImage={cover ? images[0] : undefined}
      intro={t("listingPreview.reviewTheCoverAndGalleryOrderBefore2", {
        defaultValue:
          "Review the cover and gallery order before publication. Preview images require staff access and expire after 45 seconds; loading them does not publish this listing.",
      })}
      gallery={
        <div ref={gallery}>
          {ids.length && !images.length ? (
            <p>
              {t("listingPreview.loadThePrivatePreviewImagesAboveTo", {
                defaultValue:
                  "Load the private preview images above to check the selected gallery.",
              })}
            </p>
          ) : (
            <AccountGallery images={images} title={listing.product.title} />
          )}
        </div>
      }
    >
      {!!ids.length && (
        <Button
          ref={loadButton}
          variant="secondary"
          data-size="sm"
          busy={busy}
          busyLabel={t("listingPreview.loadingPrivatePreviews", {
            defaultValue: "Loading private previews…",
          })}
          onClick={() => void load()}
        >
          {images.length
            ? t("listingPreview.refreshPrivatePreviewImages", {
                defaultValue: "Refresh private preview images",
              })
            : t("listingPreview.loadPrivatePreviewImages", {
                defaultValue: "Load private preview images",
              })}
        </Button>
      )}
      <ErrorNotice error={error} />
      {!!ids.length && !cover && <MissingCover />}
    </PreviewFrame>
  );
}
