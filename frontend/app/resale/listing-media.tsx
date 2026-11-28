import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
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
  VID_MB,
  VID_MIN,
  type SlotKey,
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
import { Disclosure } from "../ui/primitives/disclosure";
import "./listing-media.css";

/** Seller slot labels (owner MEDIA202 wording, UX §2.4). */
export function sellerSlotLabel(slot: SlotKey): string {
  switch (slot) {
    case "profile":
      return "Profile";
    case "seasons":
      return "All seasons match & win rate";
    case "other":
      return "Any other";
    case "video":
      return "Video of Elite and higher skins";
  }
}

export type SellerOriginals = {
  media: readonly SlotMedia[];
  error?: unknown;
  reload?: (() => void) | undefined;
};

/** Registers a validation target so summaries can link and focus it. */
function useMediaField(name: string, id: string, label: string, on = true) {
  const validation = useContext(FieldValidation);
  const register = validation?.register;
  useEffect(() => {
    if (on && register) return register({ name, id, label });
  }, [register, name, id, label, on]);
  return {
    error: on ? fieldError(validation, name) : undefined,
    correct: () => validation?.correct(name),
  };
}

function useWide(query = "(min-width: 1024px)") {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(query);
    const update = () => {
      setWide(media.matches);
    };
    update();
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
    };
  }, [query]);
  return wide;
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
 * Staff-built listing media (UX §4.2): a card thumbnail, up to four ordered
 * pictures and one video, for seller and PLAYORA listings alike. Seller
 * originals are shown beside it for viewing and download only.
 */
export function ListingMediaEditor({
  listingId,
  product,
  update,
  video,
  seller,
  visible,
  report,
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
  /** PLAYORA-owned: earlier gallery ids are staff artwork. */
  owned?: boolean;
}) {
  const id = useId();
  const [live, setLive] = useState("");
  const announce = useCallback((message: string) => {
    setLive(message);
  }, []);
  const [addKey, setAddKey] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const pictures = product.picture_ids ?? [];
  const legacy = product.media_ids;
  const thumbnail = product.thumbnail_id ?? "";
  const videoID = product.video_id ?? "";

  const thumbField = useMediaField(
    "product.thumbnail_id",
    `${id}-thumbnail`,
    "Thumbnail",
  );
  const pictureField = useMediaField(
    "product.picture_ids",
    pictures.length < 4 ? `${id}-add` : `${id}-picture-${pictures.at(0) ?? ""}`,
    "Pictures",
  );
  const videoField = useMediaField("product.video_id", `${id}-video`, "Video");
  // Each field needs its own target: the registry keys fields by element id.
  const legacyField = useMediaField(
    "product.media_ids",
    `${id}-earlier`,
    "Earlier pictures",
    legacy.length > 0 || !!product.cover_media_id,
  );
  const coverField = useMediaField(
    "product.cover_media_id",
    `${id}-earlier-cover`,
    "Earlier card picture",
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
      ? "This video is no longer available. Replace it."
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

  const editor = (
    <div className="listing-media-staff">
      <h2 className="section-heading">Listing media</h2>
      <p>Uploads stay private until the listing is published.</p>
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
      <div className="listing-media-group">
        <div className="listing-media-thumbnail">
          <ReportedSlot
            reportKey="thumbnail"
            report={report}
            title="Thumbnail"
            help="Shown on account cards."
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
        </div>
      </div>
      <section
        className="listing-media-group"
        aria-labelledby={`${id}-pictures-title`}
      >
        <h3 id={`${id}-pictures-title`} className="subsection-heading">
          Pictures
        </h3>
        <p className="listing-media-help">
          Shown on the account page in this order.
        </p>
        {pictureField.error && (
          <p className="field-error">{pictureField.error}</p>
        )}
        <ol className="listing-media-pictures">
          {pictures.map((picture, index) => (
            <li key={picture} data-picture-id={picture}>
              <ReportedSlot
                reportKey={`picture-${picture}`}
                report={report}
                title={`Picture ${String(index + 1)}`}
                adapter={{ kind: "artwork" }}
                inputId={`${id}-picture-${picture}`}
                announce={announce}
                value={{
                  id: picture,
                  kind: "image",
                  src: adminArtwork(picture),
                }}
                bind={(asset) => {
                  const next = artworkID(asset);
                  setPictures((ids) =>
                    next
                      ? ids.map((value) => (value === picture ? next : value))
                      : ids.filter((value) => value !== picture),
                  );
                }}
                actions={
                  <>
                    <button
                      type="button"
                      className="media-slot-action"
                      data-move="up"
                      aria-label={`Move picture ${String(index + 1)} up`}
                      disabled={index === 0}
                      onClick={() => {
                        setPictures((ids) => move(ids, picture, -1));
                        focusMove(picture, "up");
                      }}
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      className="media-slot-action"
                      data-move="down"
                      aria-label={`Move picture ${String(index + 1)} down`}
                      disabled={index === pictures.length - 1}
                      onClick={() => {
                        setPictures((ids) => move(ids, picture, 1));
                        focusMove(picture, "down");
                      }}
                    >
                      Move down
                    </button>
                  </>
                }
              />
            </li>
          ))}
          {pictures.length < 4 && (
            <li key={`add-${String(addKey)}`} className="listing-media-add">
              <ReportedSlot
                reportKey={`add-${String(addKey)}`}
                report={report}
                title={`Picture ${String(pictures.length + 1)}`}
                adapter={{ kind: "artwork" }}
                inputId={`${id}-add`}
                announce={announce}
                value={null}
                bind={(asset) => {
                  const next = artworkID(asset);
                  if (!next) return;
                  setPictures((ids) =>
                    ids.includes(next) || ids.length >= 4
                      ? ids
                      : [...ids, next],
                  );
                  // A fresh empty slot takes this one's place.
                  setAddKey((key) => key + 1);
                }}
              />
            </li>
          )}
        </ol>
      </section>
      <div className="listing-media-group listing-media-video">
        <ReportedSlot
          reportKey="video"
          report={report}
          title="Video"
          aspect="16:9"
          help={`Plays in the account page viewer. MP4 or MOV, up to ${String(VID_MB)} MB and ${String(VID_MIN)} min.`}
          adapter={{
            kind: "video",
            purpose: "listing",
            resumeScope: listingId,
          }}
          inputId={`${id}-video`}
          announce={announce}
          error={videoField.error ?? unavailable}
          warning={videoWarning(videoInfo)}
          value={videoValue}
          resolvePreview={resolveVideo}
          bind={(next) => {
            withMedia(() => ({ video_id: next }));
            videoField.correct();
          }}
        />
      </div>
      <p className="media-slot-live" role="status">
        {live}
      </p>
    </div>
  );
  return (
    <div
      ref={root}
      className="listing-media"
      data-seller={seller ? "true" : undefined}
    >
      {seller && visible && <SellerOriginalsPanel originals={seller} />}
      {editor}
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
      <h3 id={`${id}-title`} className="subsection-heading">
        Earlier pictures ({ordered.length})
      </h3>
      <p className="listing-media-help">
        The published listing keeps these until you publish again. Adding
        listing media replaces them.
      </p>
      {error && <p className="field-error">{error}</p>}
      {ordered.length > 4 && !error && (
        <p className="listing-media-help">Keep up to 4 pictures.</p>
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
                alt={`Earlier gallery item ${String(index + 1)}`}
                loading="lazy"
              />
            ) : (
              <EarlierSellerImage
                id={value}
                label={`Earlier gallery item ${String(index + 1)}`}
              />
            )}
            <span>
              Earlier picture {index + 1}
              {value === cover ? " · Card picture" : ""}
            </span>
            <button
              type="button"
              className="media-slot-action"
              aria-label={`Remove earlier picture ${String(index + 1)}`}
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
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Earlier seller gallery images load through short-lived staff grants. */
function EarlierSellerImage({ id, label }: { id: string; label: string }) {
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
    return <span className="listing-media-missing">Preview unavailable</span>;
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
  const wide = useWide();
  const headingId = useId();
  const body: ReactNode = (
    <>
      <ErrorNotice error={originals.error} />
      {!!originals.error && originals.reload && (
        <button
          type="button"
          className="button compact"
          onClick={originals.reload}
        >
          Retry seller originals
        </button>
      )}
      <SellerMediaSet
        media={originals.media}
        title="Seller originals"
        viewerLabel="Seller originals"
        layout="column"
      />
    </>
  );
  return wide ? (
    <aside className="listing-originals" aria-labelledby={headingId}>
      <h2 id={headingId} className="section-heading">
        Seller originals
      </h2>
      {body}
    </aside>
  ) : (
    <Disclosure
      className="listing-originals media-disclosure"
      summary={<>Seller originals ({providedCount(originals.media)})</>}
    >
      {body}
    </Disclosure>
  );
}
