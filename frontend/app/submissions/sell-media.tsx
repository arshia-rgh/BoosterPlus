import { useEffect, useId, useState } from "react";
import { ErrorNotice } from "../catalog/controls";
import { get } from "../identity/api";
import { MediaGlyph } from "../media/glyph";
import {
  MediaDownload,
  PrivateVideo,
  imageGrant,
  videoGrant,
} from "../media/download";
import { MediaViewer, useMediaViewer, type ViewerItem } from "../media/viewer";
import {
  VID_MB,
  VID_MIN,
  formatDuration,
  formatMB,
  type SlotKey,
  type SlotMedia,
} from "../media/video-model";
import { messagesSchema } from "../support/model";
import type { Submission } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";
import "../media/slot.css";
import "./sell.css";

/** The four fixed seller slots in owner order (UX §2.4). */
export const sellSlots: readonly {
  key: SlotKey;
  title: string;
  help: string;
  kind: "image" | "video";
  required?: boolean;
}[] = [
  {
    key: "profile",
    title: "Profile",
    help: "Your in-game profile page.",
    kind: "image",
    required: true,
  },
  {
    key: "seasons",
    title: "All seasons match & win rate",
    help: "Season history with matches and win rate.",
    kind: "image",
  },
  {
    key: "other",
    title: "Any other",
    help: "Anything else worth showing.",
    kind: "image",
  },
  {
    key: "video",
    title: "Video of Elite and higher skins",
    help: `MP4 or MOV, up to ${String(VID_MB)} MB and ${String(VID_MIN)} min.`,
    kind: "video",
    required: true,
  },
];
export function slotTitle(key: SlotKey) {
  return sellSlots.find((slot) => slot.key === key)?.title ?? key;
}
export function currentMedia(media: readonly SlotMedia[], key: SlotKey) {
  return media.find((item) => item.slot === key && item.current);
}

/*
 * Picture grants last one minute and are rate limited, so the same signed URL
 * is reused briefly by every preview of one file on the page.
 */
const grants = new Map<string, { at: number; url: Promise<string> }>();
const GRANT_REUSE = 45_000;
export function cachedImageGrant(id: string, admin: boolean) {
  const key = `${admin ? "admin" : "seller"}:${id}`;
  const hit = grants.get(key);
  if (hit && Date.now() - hit.at < GRANT_REUSE) return hit.url;
  const url = imageGrant(id, admin);
  grants.set(key, { at: Date.now(), url });
  url.catch(() => {
    if (grants.get(key)?.url === url) grants.delete(key);
  });
  return url;
}
/** Test hook: forget reused grants. */
export function forgetGrants() {
  grants.clear();
}

/** True when the seller sent screenshots as messages before MEDIA202. */
export function useLegacyScreenshots(conversationId: string, admin: boolean) {
  const [legacy, setLegacy] = useState<{ id: string; found: boolean }>();
  useEffect(() => {
    if (!conversationId) return;
    let active = true;
    get(
      `${admin ? "/admin" : ""}/conversations/${encodeURIComponent(conversationId)}/messages?after=0`,
      messagesSchema,
    )
      .then((result) => {
        if (active)
          setLegacy({
            id: conversationId,
            found: result.messages.some(
              (message) =>
                message.sender_role === "customer" &&
                (message.attachments?.length ?? 0) > 0,
            ),
          });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [conversationId, admin]);
  return legacy?.id === conversationId && legacy.found;
}

const types: Record<string, string> = {
  "image/jpeg": "JPEG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "video/mp4": "MP4",
  "video/quicktime": "MOV",
};
/** "JPEG · 1.2 MB · 1080 × 2400" / "MP4 · 182 MB · 2:41". */
export function mediaMeta(item: SlotMedia) {
  return [
    types[item.content_type] ?? "",
    item.size ? formatMB(item.size) : "",
    item.kind === "image" && item.width && item.height
      ? `${String(item.width)} × ${String(item.height)}`
      : "",
    item.kind === "video" && item.duration_ms
      ? formatDuration(item.duration_ms)
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function GrantedPicture({
  id,
  admin,
  alt,
}: {
  id: string;
  admin: boolean;
  alt: string;
}) {
  const [source, setSource] = useState<{ id: string; url: string }>();
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let active = true;
    cachedImageGrant(id, admin)
      .then((url) => {
        if (active) setSource({ id, url });
      })
      .catch(() => {
        if (active) setFailed(id);
      });
    return () => {
      active = false;
    };
  }, [id, admin]);
  if (failed === id || source?.id !== id)
    return (
      <span className="media-slot-placeholder">
        <MediaGlyph kind="image" />
      </span>
    );
  return (
    <img
      src={source.url}
      alt={alt}
      onError={() => {
        setFailed(id);
      }}
    />
  );
}

/** One read-only seller slot card (seller summary and admin review). */
export function SellerMediaCard({
  title,
  kind,
  item,
  admin,
  onView,
}: {
  title: string;
  kind: "image" | "video";
  item: SlotMedia | undefined;
  admin: boolean;
  onView?: ((opener: HTMLElement) => void) | undefined;
}) {
  const titleId = useId();
  const ready = item?.state === "ready";
  const status = !item
    ? "Not provided"
    : item.state === "rejected"
      ? "Not accepted"
      : ready
        ? ""
        : "Not ready";
  const meta = item && ready ? mediaMeta(item) : "";
  let preview;
  if (item && ready && item.kind === "video" && admin)
    preview = (
      <div className="media-slot-preview sell-media-video">
        <PrivateVideo
          id={item.id}
          label={`${title} — seller video`}
          durationMs={item.duration_ms}
        />
      </div>
    );
  else
    preview = (
      <div className="media-slot-preview">
        {item && ready && item.kind === "image" ? (
          <GrantedPicture
            id={item.id}
            admin={admin}
            alt={`${title} — seller picture`}
          />
        ) : (
          <span className="media-slot-placeholder">
            <MediaGlyph kind={item?.state === "rejected" ? "warning" : kind} />
          </span>
        )}
        {item && ready && item.kind === "video" && (
          <>
            <span className="media-slot-play" aria-hidden="true">
              <MediaGlyph kind="play" />
            </span>
            {item.duration_ms ? (
              <span className="media-slot-chips">
                <span className="media-slot-chip">
                  {formatDuration(item.duration_ms)}
                </span>
              </span>
            ) : null}
          </>
        )}
      </div>
    );
  return (
    <article
      className="media-slot sell-media-card"
      data-phase={!item ? "empty" : ready ? "ready" : item.state}
      aria-labelledby={titleId}
    >
      <header className="media-slot-head">
        <strong id={titleId}>{title}</strong>
      </header>
      {preview}
      {(status || meta) && (
        <p className="media-slot-status">
          {status && <span className="media-slot-text">{status}</span>}
          {meta && <span className="media-slot-detail">{meta}</span>}
        </p>
      )}
      {admin && item && ready && (
        <div className="media-slot-actions">
          {onView && (
            <button
              type="button"
              className="media-slot-action"
              aria-label={`View ${title}`}
              aria-haspopup="dialog"
              onClick={(event) => {
                onView(event.currentTarget);
              }}
            >
              View
            </button>
          )}
          <MediaDownload
            name={`Download ${title}`}
            grant={() => sellerDownload(item)}
          />
        </div>
      )}
    </article>
  );
}

function sellerDownload(item: SlotMedia) {
  return item.kind === "video"
    ? videoGrant(item.id, "download", "admin")
    : imageGrant(item.id);
}

/** Small 64 px preview for a replaced file row. */
function ReplacedThumb({ item, title }: { item: SlotMedia; title: string }) {
  if (item.state === "ready" && item.kind === "image")
    return (
      <GrantedPicture
        id={item.id}
        admin
        alt={`${title} — replaced seller picture`}
      />
    );
  return (
    <span className="media-slot-placeholder">
      <MediaGlyph kind={item.kind} />
    </span>
  );
}

/**
 * Superseded seller files, subordinate to the current ones (MEDIA202 R1-06):
 * one closed disclosure of compact rows. Unready files show "Not ready" only.
 */
export function ReplacedFiles({
  items,
  view,
}: {
  items: readonly SlotMedia[];
  view: (item: SlotMedia, opener: HTMLElement) => void;
}) {
  if (!items.length) return null;
  return (
    <Disclosure
      className="sell-replaced media-disclosure"
      summary={<>Replaced files ({items.length})</>}
    >
      <ul className="sell-replaced-list">
        {items.map((item) => {
          const title = slotTitle(item.slot);
          const ready = item.state === "ready";
          return (
            <li key={item.id} className="sell-replaced-row">
              <span className="sell-replaced-thumb">
                {ready ? (
                  <ReplacedThumb item={item} title={title} />
                ) : (
                  <span className="media-slot-placeholder" aria-hidden="true" />
                )}
              </span>
              <span className="sell-replaced-text">
                <strong>{title}</strong>{" "}
                <span className="media-slot-tag">Replaced</span>
                {!ready && (
                  <span className="sell-replaced-state">
                    {item.state === "rejected" ? "Not accepted" : "Not ready"}
                  </span>
                )}
              </span>
              {ready && (
                <span className="sell-replaced-actions">
                  <button
                    type="button"
                    className="media-slot-action"
                    aria-label={`View ${title} (replaced)`}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      view(item, event.currentTarget);
                    }}
                  >
                    View
                  </button>
                  <MediaDownload
                    name={`Download ${title} (replaced)`}
                    grant={() => sellerDownload(item)}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </Disclosure>
  );
}

/**
 * Every seller upload for staff (MEDIA202 UX §4.1/§4.2, R1-06): current
 * slots first, then the closed “Replaced files (n)” disclosure, with one
 * viewer over all ready files. Shared by the submission review panel and
 * the listing editor's Seller originals.
 */
export function SellerMediaSet({
  media,
  title,
  layout = "grid",
  viewerLabel,
}: {
  media: readonly SlotMedia[];
  /** Used in viewer names, e.g. the submission title. */
  title: string;
  /** grid: 2 × 2 cards; column: a single column with compact empty slots. */
  layout?: "grid" | "column";
  /** Viewer dialog name; defaults to "{title} seller media". */
  viewerLabel?: string | undefined;
}) {
  const viewer = useMediaViewer();
  const [items, setItems] = useState<ViewerItem[]>([]);
  const [error, setError] = useState<unknown>(null);
  const current = sellSlots.map((slot) => ({
    slot,
    item: currentMedia(media, slot.key),
  }));
  const replaced = sellSlots.flatMap((slot) =>
    media.filter((item) => item.slot === slot.key && !item.current),
  );
  const viewable = [
    ...current.flatMap(({ item }) => (item ? [item] : [])),
    ...replaced,
  ].filter((item) => item.state === "ready");
  async function view(target: SlotMedia, opener: HTMLElement) {
    setError(null);
    try {
      const resolved = await Promise.all(
        viewable.map(async (item): Promise<ViewerItem> => {
          const label = `${title} — ${slotTitle(item.slot)}${item.current ? "" : " (replaced)"}`;
          return item.kind === "video"
            ? {
                kind: "video",
                src: await videoGrant(item.id, "preview", "admin"),
                alt: label,
                durationMs: item.duration_ms,
                renew: () => videoGrant(item.id, "preview", "admin"),
              }
            : {
                kind: "image",
                src: await cachedImageGrant(item.id, true),
                alt: label,
              };
        }),
      );
      setItems(resolved);
      viewer.open(
        Math.max(
          0,
          viewable.findIndex((item) => item.id === target.id),
        ),
        { opener },
      );
    } catch (cause) {
      setError(cause);
    }
  }
  return (
    <>
      <ErrorNotice error={error} />
      <div
        className={layout === "grid" ? "sell-media-grid" : "sell-media-column"}
      >
        {current.map(({ slot, item }) =>
          !item && layout === "column" ? (
            <EmptySlot key={slot.key} title={slot.title} />
          ) : (
            <SellerMediaCard
              key={slot.key}
              title={slot.title}
              kind={slot.kind}
              item={item}
              admin
              onView={
                item
                  ? (opener) => {
                      void view(item, opener);
                    }
                  : undefined
              }
            />
          ),
        )}
      </div>
      <ReplacedFiles
        items={replaced}
        view={(item, opener) => {
          void view(item, opener);
        }}
      />
      <MediaViewer
        {...viewer.props}
        items={items}
        label={viewerLabel ?? `${title} seller media`}
      />
    </>
  );
}

/** Compact dashed card for a read-only slot without a file. */
function EmptySlot({ title }: { title: string }) {
  return (
    <article className="sell-media-empty" aria-label={title}>
      <strong>{title}</strong>
      <span>Not provided</span>
    </article>
  );
}

/** Current seller files provided, excluding replaced ones (R1-06 count). */
export function providedCount(media: readonly SlotMedia[]) {
  return sellSlots.filter((slot) => currentMedia(media, slot.key)).length;
}

/** Seller's own view-only slots on the account sale record (UX §2.7). */
export function SellerMediaSummary({ value }: { value: Submission }) {
  const legacy = useLegacyScreenshots(value.conversation_id, false);
  return (
    <section className="sell-media-summary" aria-label="Photos & video">
      <h4>Photos &amp; video</h4>
      {legacy && <p className="quiet">Earlier screenshots stay in Messages.</p>}
      <div className="sell-media-grid">
        {sellSlots.map((slot) => {
          const item = currentMedia(value.media, slot.key);
          // R2-09: empty read-only slots use the compact dashed card.
          return item ? (
            <SellerMediaCard
              key={slot.key}
              title={slot.title}
              kind={slot.kind}
              item={item}
              admin={false}
            />
          ) : (
            <EmptySlot key={slot.key} title={slot.title} />
          );
        })}
      </div>
    </section>
  );
}

/** Admin submission review: every seller upload, viewable and downloadable (UX §4.1). */
export function AdminSellerMedia({ value }: { value: Submission }) {
  const headingId = useId();
  const draft = value.submission.state === "draft";
  // Unsubmitted drafts stay private: their conversation is not read.
  const legacy = useLegacyScreenshots(draft ? "" : value.conversation_id, true);
  if (draft) return null;
  return (
    <section className="sell-media-admin" aria-labelledby={headingId}>
      <h2 id={headingId} className="section-heading">
        Seller media
      </h2>
      {legacy && <p className="quiet">Earlier screenshots are in Messages.</p>}
      <SellerMediaSet media={value.media} title={value.submission.title} />
    </section>
  );
}
