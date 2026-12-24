import { useI18n } from "../i18n/provider";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { ErrorNotice } from "../catalog/controls";
import { FieldValidation, fieldError } from "../ui/form-validation";
import {
  MediaSlot,
  type MediaActivity,
  type MediaSlotItem,
  type MediaSlotProps,
} from "../media/slot";
import { imageGrant, videoGrant } from "../media/download";
import {
  PICTURE_TYPES,
  VID_MB,
  VID_MIN,
  type SlotMedia,
} from "../media/video-model";
import {
  videoWarning,
  useStaffVideo,
  type StaffVideoInfo,
} from "../artwork/staff-video";
import { SellerMediaSet, providedCount } from "../submissions/sell-media";
import { adminArtwork } from "./listing-preview";
import type { Listing, Product } from "./model";
import { Icon } from "../ui/icon";
import { separator } from "../ui/separators";
import { Button } from "../ui/primitives";
import { Disclosure } from "../ui/primitives/disclosure";
import "./listing-media.css";

export type SellerOriginals = {
  media: readonly SlotMedia[];
  error?: unknown;
  reload?: (() => void) | undefined;
};

/** Registers a validation target so summaries can link and focus it. */
function useMediaField(name: string, id: string, label: string, on = true) {
  const { t, locale } = useI18n("resale");
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  useEffect(() => {
    if (on && register) return register({ name, id, label });
  }, [register, name, id, label, on]);
  return {
    error: on ? fieldError(validation, name, t, locale) : undefined,
    correct: () => validation?.correct(name),
  };
}

function videoState(state: string): string {
  switch (state) {
    case "ready":
    case "rejected":
      return state;
    case "deleted":
    case "missing":
      return "rejected";
    default:
      return "checking";
  }
}

/**
 * Staff-built listing media (canvas AdmAccount): a card picture, one video and
 * up to four ordered pictures, for seller and PLAYORA listings alike. Seller
 * originals stay closed below them, for viewing and download only.
 */
export function ListingMediaEditor({
  listingId,
  product,
  update,
  video,
  seller,
  visible,
  report,
  uploading = false,
  owned = false,
}: {
  listingId: string;
  product: Product;
  /** Functional update: uploads bind after their own asynchronous checks. */
  update: (change: (product: Product) => Product) => void;
  /** The saved draft's listing video summary, from the listing read. */
  video?: Listing["video"] | undefined;
  /** Seller listings only; undefined for PLAYORA-owned listings. */
  seller?: SellerOriginals | null | undefined;
  /** Seller originals request grants, so they render only while shown. */
  visible: boolean;
  report?: Report | undefined;
  /** An upload or its check is still running. */
  uploading?: boolean;
  /** PLAYORA-owned: earlier gallery ids are staff artwork. */
  owned?: boolean;
}) {
  const { t, locale, formatNumber } = useI18n("resale");
  const id = useId();
  const [live, setLive] = useState("");
  const announce = useCallback((message: string) => {
    setLive(message);
  }, []);
  // Pictures still uploading; each joins the ordered list once it is saved.
  const [adding, setAdding] = useState<{ key: string; file: File }[]>([]);
  const [tooMany, setTooMany] = useState(false);
  const chooser = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const pictures = product.picture_ids ?? [];
  const full = pictures.length + adding.length >= 4;
  const legacy = product.media_ids;
  const thumbnail = product.thumbnail_id ?? "";
  const videoID = product.video_id ?? "";

  const thumbField = useMediaField(
    "product.thumbnail_id",
    `${id}-thumbnail`,
    t("listingMedia.cardPicture", { defaultValue: "Card picture" }),
  );
  const pictureField = useMediaField(
    "product.picture_ids",
    !full ? `${id}-add` : `${id}-picture-${pictures.at(0) ?? ""}`,
    t("listingMedia.pictures", { defaultValue: "Pictures" }),
  );
  const videoField = useMediaField(
    "product.video_id",
    `${id}-video`,
    t("listingMedia.video", { defaultValue: "Video" }),
  );
  // Each field needs its own target: the registry keys fields by element id.
  const legacyField = useMediaField(
    "product.media_ids",
    `${id}-earlier`,
    t("listingMedia.earlierPictures", { defaultValue: "Earlier pictures" }),
    legacy.length > 0 || !!product.cover_media_id,
  );
  const coverField = useMediaField(
    "product.cover_media_id",
    `${id}-earlier-cover`,
    t("listingMedia.earlierCardPicture", {
      defaultValue: "Earlier card picture",
    }),
    legacy.length > 0 || !!product.cover_media_id,
  );

  /** New listing media replace the earlier gallery (they are exclusive). */
  const withMedia = (change: (p: Product) => Partial<Product>) => {
    update((p) => {
      const next = { ...p, ...change(p) };
      if (next.thumbnail_id || next.picture_ids?.length || next.video_id) {
        next.media_ids = [];
        next.cover_media_id = "";
      }
      return next;
    });
    legacyField.correct();
    coverField.correct();
  };
  const setPictures = (change: (ids: string[]) => string[]) => {
    withMedia((p) => ({ picture_ids: change(p.picture_ids ?? []) }));
    pictureField.correct();
  };

  const known: StaffVideoInfo | null =
    video && video.id === videoID
      ? {
          id: video.id,
          state: video.state,
          durationMs: video.duration_ms,
          codec: video.video_codec,
          size: video.size,
        }
      : null;
  const videoInfo = useStaffVideo(videoID, known);
  const videoValue: MediaSlotItem | null = videoID
    ? {
        id: videoID,
        kind: "video",
        state: videoInfo ? videoState(videoInfo.state) : undefined,
        durationMs: videoInfo?.durationMs || undefined,
      }
    : null;
  const resolveVideo = useCallback(
    (item: MediaSlotItem) => videoGrant(item.id, "preview", "admin"),
    [],
  );
  const unavailable =
    videoInfo && ["deleted", "missing"].includes(videoInfo.state)
      ? t("listingMedia.thisVideoIsNoLongerAvailableReplace", {
          defaultValue: "This video is no longer available. Replace it.",
        })
      : undefined;

  function focusMove(pictureId: string, direction: "up" | "down") {
    requestAnimationFrame(() => {
      const card = root.current?.querySelector<HTMLElement>(
        `[data-picture-id="${pictureId}"]`,
      );
      const preferred = card?.querySelector<HTMLButtonElement>(
        `button[data-move="${direction}"]`,
      );
      const other = card?.querySelector<HTMLButtonElement>(
        `button[data-move="${direction === "up" ? "down" : "up"}"]`,
      );
      (preferred && !preferred.disabled ? preferred : other)?.focus();
    });
  }

  /** A removed picture's buttons are gone: carry on from "Upload images". */
  function focusUpload() {
    requestAnimationFrame(() => document.getElementById(`${id}-add`)?.focus());
  }

  return (
    <div ref={root} className="listing-media">
      <p className="staff-small staff-muted">
        {t("listingMedia.uploadsStayPrivateUntilTheListingIs", {
          defaultValue: "Uploads stay private until the listing is published.",
        })}
      </p>
      {(legacy.length > 0 || product.cover_media_id) && (
        <EarlierPictures
          id={`${id}-earlier`}
          coverTarget={`${id}-earlier-cover`}
          ids={legacy}
          cover={product.cover_media_id ?? ""}
          artwork={owned}
          error={[legacyField.error, coverField.error]
            .filter(Boolean)
            .join(" ")}
          remove={(target) => {
            update((p) => {
              const ids = p.media_ids.filter((value) => value !== target);
              const cover =
                p.cover_media_id === target
                  ? (ids.at(0) ?? "")
                  : (p.cover_media_id ?? "");
              return { ...p, media_ids: ids, cover_media_id: cover };
            });
            legacyField.correct();
            coverField.correct();
          }}
        />
      )}
      <div className="listing-media-pair">
        <ReportedSlot
          reportKey="thumbnail"
          report={report}
          title={t("listingMedia.cardPicture", {
            defaultValue: "Card picture",
          })}
          help={t("listingMedia.shownOnAccountCards", {
            defaultValue: "Shown on account cards.",
          })}
          adapter={{ kind: "artwork" }}
          aspect="1:1"
          inputId={`${id}-thumbnail`}
          announce={announce}
          error={thumbField.error}
          value={
            thumbnail
              ? {
                  id: thumbnail,
                  kind: "image",
                  src: adminArtwork(thumbnail, "card"),
                }
              : null
          }
          bind={(asset) => {
            withMedia(() => ({ thumbnail_id: artworkID(asset) }));
            thumbField.correct();
          }}
        />
        <ReportedSlot
          reportKey="video"
          report={report}
          title={t("listingMedia.video", { defaultValue: "Video" })}
          aspect="16:9"
          help={t("listingMedia.playsOnTheAccountPage", {
            defaultValue:
              "Plays on the account page. MP4 or MOV, up to {{size}} MB and {{minutes}} min.",
            size: formatNumber(VID_MB),
            minutes: formatNumber(VID_MIN),
          })}
          adapter={{
            kind: "video",
            purpose: "listing",
            resumeScope: listingId,
          }}
          inputId={`${id}-video`}
          announce={announce}
          error={videoField.error ?? unavailable}
          warning={videoWarning(videoInfo, t, locale)}
          value={videoValue}
          resolvePreview={resolveVideo}
          bind={(next) => {
            withMedia(() => ({ video_id: next }));
            videoField.correct();
          }}
        />
      </div>
      <section
        className="listing-media-gallery"
        aria-labelledby={`${id}-pictures-title`}
      >
        <div>
          <h3 id={`${id}-pictures-title`} className="staff-h4">
            {t("listingMedia.pictures", { defaultValue: "Pictures" })}
          </h3>
          <p className="staff-small staff-subtle">
            {t("listingMedia.shownOnTheAccountPageInThis", {
              defaultValue: "Shown on the account page in this order.",
            })}
          </p>
        </div>
        {pictureField.error && (
          <p className="field-error">{pictureField.error}</p>
        )}
        {(pictures.length > 0 || adding.length > 0) && (
          <ol className="listing-media-pictures">
            {pictures.map((picture, index) => {
              const value = formatNumber(index + 1);
              return (
                <li key={picture} data-picture-id={picture}>
                  <ReportedSlot
                    reportKey={`picture-${picture}`}
                    report={report}
                    title={t("listingMedia.picture", {
                      defaultValue: "Picture {{value}}",
                      value,
                    })}
                    adapter={{ kind: "artwork" }}
                    inputId={`${id}-picture-${picture}`}
                    announce={announce}
                    // Its own icon button, beside the order.
                    removable={false}
                    value={{
                      id: picture,
                      kind: "image",
                      src: adminArtwork(picture),
                    }}
                    bind={(asset) => {
                      const next = artworkID(asset);
                      setPictures((ids) =>
                        ids.map((value) => (value === picture ? next : value)),
                      );
                    }}
                    actions={
                      <>
                        <button
                          type="button"
                          className="icon-button"
                          data-move="up"
                          aria-label={t("listingMedia.movePictureEarlier", {
                            defaultValue: "Move picture {{value}} earlier",
                            value,
                          })}
                          disabled={index === 0}
                          onClick={() => {
                            setPictures((ids) => move(ids, picture, -1));
                            focusMove(picture, "up");
                          }}
                        >
                          <Icon name="arrow-left" directional />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          data-move="down"
                          aria-label={t("listingMedia.movePictureLater", {
                            defaultValue: "Move picture {{value}} later",
                            value,
                          })}
                          disabled={index === pictures.length - 1}
                          onClick={() => {
                            setPictures((ids) => move(ids, picture, 1));
                            focusMove(picture, "down");
                          }}
                        >
                          <Icon name="arrow-right" directional />
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={t("listingMedia.removePicture", {
                            defaultValue: "Remove picture {{value}}",
                            value,
                          })}
                          onClick={() => {
                            setPictures((ids) =>
                              ids.filter((value) => value !== picture),
                            );
                            focusUpload();
                          }}
                        >
                          <Icon name="x" />
                        </button>
                      </>
                    }
                  />
                </li>
              );
            })}
            {adding.map(({ key, file }, index) => {
              const value = formatNumber(pictures.length + index + 1);
              const drop = () => {
                setAdding((old) => old.filter((item) => item.key !== key));
              };
              return (
                <li key={key}>
                  <ReportedSlot
                    reportKey={`add-${key}`}
                    report={report}
                    title={t("listingMedia.picture", {
                      defaultValue: "Picture {{value}}",
                      value,
                    })}
                    adapter={{ kind: "artwork" }}
                    announce={announce}
                    value={null}
                    file={file}
                    bind={(asset) => {
                      const next = artworkID(asset);
                      if (!next) return;
                      setPictures((ids) =>
                        ids.includes(next) || ids.length >= 4
                          ? ids
                          : [...ids, next],
                      );
                      drop();
                    }}
                    actions={
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t("listingMedia.removePicture", {
                          defaultValue: "Remove picture {{value}}",
                          value,
                        })}
                        onClick={() => {
                          drop();
                          focusUpload();
                        }}
                      >
                        <Icon name="x" />
                      </button>
                    }
                  />
                </li>
              );
            })}
          </ol>
        )}
        <div className="listing-media-upload">
          <input
            ref={chooser}
            type="file"
            accept={PICTURE_TYPES.join(",")}
            multiple
            hidden
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              const room = 4 - pictures.length - adding.length;
              setTooMany(files.length > room);
              setAdding((old) => [
                ...old,
                ...files
                  .slice(0, Math.max(0, room))
                  .map((file) => ({ key: crypto.randomUUID(), file })),
              ]);
            }}
          />
          <Button
            id={`${id}-add`}
            variant="secondary"
            aria-disabled={full || undefined}
            aria-describedby={`${id}-add-note`}
            onClick={() => {
              if (!full) chooser.current?.click();
            }}
          >
            <Icon name="upload" size="sm" />
            {t("listingMedia.uploadImages", { defaultValue: "Upload images" })}
          </Button>
          <span
            id={`${id}-add-note`}
            className="staff-small staff-subtle"
            role="status"
          >
            {[
              full || tooMany
                ? t("listingMedia.keepUpTo4Pictures", {
                    defaultValue: "Keep up to 4 pictures.",
                  })
                : "",
              uploading
                ? t("inventory.waitForUploadsToFinish", {
                    defaultValue: "Wait for uploads to finish.",
                  })
                : "",
            ]
              .filter(Boolean)
              .join(" ")}
          </span>
        </div>
      </section>
      {seller && visible && <SellerOriginalsPanel originals={seller} />}
      <p className="media-slot-live" role="status">
        {live}
      </p>
    </div>
  );
}

type Report = (key: string) => (activity: MediaActivity) => void;

/**
 * A slot that reports its activity under `reportKey` for publish/leave guards,
 * and reports idle when it unmounts (e.g. after a replacement re-keys it).
 */
function ReportedSlot({
  reportKey,
  report,
  ...props
}: MediaSlotProps & { reportKey: string; report?: Report | undefined }) {
  const reporter = report?.(reportKey);
  useEffect(
    () => () => {
      reporter?.("idle");
    },
    [reporter],
  );
  const onActivity = useCallback(
    (activity: MediaActivity) => {
      reporter?.(activity);
    },
    [reporter],
  );
  return <MediaSlot {...props} onActivity={onActivity} />;
}

/** Admin artwork upload returns `/api/v1/artwork/{id}/wide`; store the id. */
export function artworkID(asset: string): string {
  if (!asset) return "";
  return /\/artwork\/([0-9a-f-]{36})\/wide$/.exec(asset)?.[1] ?? asset;
}

function move(ids: string[], target: string, direction: number): string[] {
  const index = ids.indexOf(target);
  const swap = index + direction;
  if (index < 0 || swap < 0 || swap >= ids.length) return ids;
  const other = ids.at(swap);
  if (other === undefined) return ids;
  return ids.map((value, i) =>
    i === index ? other : i === swap ? target : value,
  );
}

/** Earlier gallery (before MEDIA202): remove only; new media replace it. */
function EarlierPictures({
  id,
  coverTarget,
  ids,
  cover,
  artwork,
  error,
  remove,
}: {
  id: string;
  /** Focus target for card-picture issues: its item, else the list. */
  coverTarget: string;
  ids: readonly string[];
  cover: string;
  artwork: boolean;
  error: string;
  remove: (id: string) => void;
}) {
  const { t, formatNumber } = useI18n("resale");
  const ordered =
    cover && ids.includes(cover)
      ? [cover, ...ids.filter((value) => value !== cover)]
      : [...ids];
  const list = useRef<HTMLUListElement>(null);
  const coverInList = !!cover && ids.includes(cover);
  return (
    <section
      id={id}
      tabIndex={-1}
      className="listing-media-earlier"
      aria-labelledby={`${id}-title`}
    >
      <h3 id={`${id}-title`} className="staff-h4">
        {t("listingMedia.earlierPictures2", {
          defaultValue: "Earlier pictures ({{length}})",
          length: ordered.length,
        })}
      </h3>
      <p className="staff-small staff-subtle">
        {t("listingMedia.thePublishedListingKeepsTheseUntilYou", {
          defaultValue:
            "The published listing keeps these until you publish again. Adding listing media replaces them.",
        })}
      </p>
      {error && <p className="field-error">{error}</p>}
      {ordered.length > 4 && !error && (
        <p className="staff-small staff-subtle">
          {t("listingMedia.keepUpTo4Pictures", {
            defaultValue: "Keep up to 4 pictures.",
          })}
        </p>
      )}
      <ul
        ref={list}
        id={coverInList ? undefined : coverTarget}
        tabIndex={coverInList ? undefined : -1}
      >
        {ordered.map((value, index) => (
          <li key={value} id={value === cover ? coverTarget : undefined}>
            {artwork ? (
              <img
                src={adminArtwork(value, "thumb")}
                alt={t("listingMedia.earlierGalleryItem", {
                  defaultValue: "Earlier gallery item {{value}}",
                  value: String(index + 1),
                })}
                loading="lazy"
              />
            ) : (
              <EarlierSellerImage
                id={value}
                label={t("listingMedia.earlierGalleryItem", {
                  defaultValue: "Earlier gallery item {{value}}",
                  value: String(index + 1),
                })}
              />
            )}
            <span>
              {t("listingMedia.earlierPicture", {
                defaultValue: "Earlier picture {{value}}",
                value: formatNumber(index + 1),
              })}
              {value === cover && (
                <>
                  {separator}
                  {t("listingMedia.cardPicture", {
                    defaultValue: "Card picture",
                  })}
                </>
              )}
            </span>
            <button
              type="button"
              className="media-slot-action"
              aria-label={t("listingMedia.removeEarlierPicture", {
                defaultValue: "Remove earlier picture {{value}}",
                value: String(index + 1),
              })}
              onClick={() => {
                remove(value);
                requestAnimationFrame(() => {
                  const buttons =
                    list.current?.querySelectorAll<HTMLButtonElement>("button");
                  const next =
                    buttons?.item(Math.min(index, buttons.length - 1)) ?? null;
                  (next ?? document.getElementById(id))?.focus();
                });
              }}
            >
              {t("listingMedia.remove", { defaultValue: "Remove" })}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Earlier seller gallery images load through short-lived staff grants. */
function EarlierSellerImage({ id, label }: { id: string; label: string }) {
  const { t } = useI18n("resale");
  const [url, setURL] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    imageGrant(id)
      .then((value) => {
        if (active) setURL(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id]);
  if (failed)
    return (
      <span className="listing-media-missing">
        {t("listingMedia.previewUnavailable", {
          defaultValue: "Preview unavailable",
        })}
      </span>
    );
  return url ? (
    <img
      src={url}
      alt={label}
      onError={() => {
        setFailed(true);
      }}
    />
  ) : (
    <span className="listing-media-missing" aria-hidden="true" />
  );
}

/** Seller uploads for reference: View and Download only (UX §4.1/§4.2). */
function SellerOriginalsPanel({ originals }: { originals: SellerOriginals }) {
  const { t } = useI18n("resale");
  return (
    <Disclosure
      className="listing-originals"
      summary={t("listingMedia.originalsCount", {
        defaultValue: "Seller originals ({{count, number}})",
        count: providedCount(originals.media),
      })}
    >
      <p className="staff-small staff-muted">
        {t("listingMedia.sellersOwnFiles", {
          defaultValue:
            "The seller’s own files, for viewing and download only.",
        })}
      </p>
      <ErrorNotice error={originals.error} />
      {!!originals.error && originals.reload && (
        <Button variant="secondary" data-size="sm" onClick={originals.reload}>
          {t("listingMedia.retrySellerOriginals", {
            defaultValue: "Retry seller originals",
          })}
        </Button>
      )}
      <SellerMediaSet
        media={originals.media}
        title={t("listingMedia.sellerOriginals", {
          defaultValue: "Seller originals",
        })}
        viewerLabel={t("listingMedia.sellerOriginals", {
          defaultValue: "Seller originals",
        })}
      />
    </Disclosure>
  );
}
