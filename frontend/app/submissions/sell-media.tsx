import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { localeDirection, type Locale } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import { useEffect, useId, useState } from "react";
import { ErrorNotice } from "../catalog/controls";
import { get } from "../identity/api";
import { MediaGlyph } from "../media/glyph";
import { MediaDownload, imageGrant, videoGrant } from "../media/download";
import { MediaViewer, useMediaViewer, type ViewerItem } from "../media/viewer";
import {
  PIC_MB,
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
    title: "Profile screenshot",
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
    title: "Skins video",
    help: "Your Elite and higher skins.",
    kind: "video",
    required: true,
  },
];
export function slotTitle(key: SlotKey, t?: Translator) {
  const title = sellSlots.find((slot) => slot.key === key)?.title ?? key;
  return t
    ? t(`submissions:sellMedia.slot.${key}`, { defaultValue: title })
    : title;
}
/** Only visible copy changes; required slots, kinds and identifiers stay stable. */
export function localizedSellSlots(t: Translator, locale: Locale = "en") {
  const { formatNumber } = createFormatters(locale);
  return sellSlots.map((slot) => ({
    ...slot,
    title: slotTitle(slot.key, t),
    help: t(`submissions:sellMedia.slotHelp.${slot.key}`, {
      defaultValue: slot.help,
    }),
    /** The accepted types and limits, on the upload panel's file line. */
    formats:
      slot.kind === "video"
        ? t("submissions:sellMedia.videoFormats", {
            defaultValue: "MP4 or MOV, up to {{size}} MB and {{minutes}} min",
            size: formatNumber(VID_MB),
            minutes: formatNumber(VID_MIN),
          })
        : t("submissions:sellMedia.pictureFormats", {
            defaultValue: "JPEG, PNG or WebP, up to {{size}} MB",
            size: formatNumber(PIC_MB),
          }),
  }));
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
export function mediaMeta(item: SlotMedia, locale: Locale = "en") {
  const { formatNumber } = createFormatters(locale);
  // Right to left, a size would part from its unit without its own direction.
  const part = (text: string) =>
    localeDirection(locale) === "rtl" ? `\u2068${text}\u2069` : text;
  return [
    types[item.content_type] ?? "",
    item.size ? formatMB(item.size, locale) : "",
    item.kind === "image" && item.width && item.height
      ? `${formatNumber(item.width, { useGrouping: false })} × ${formatNumber(item.height, { useGrouping: false })}`
      : "",
    item.kind === "video" && item.duration_ms
      ? formatDuration(item.duration_ms, locale)
      : "",
  ]
    .filter(Boolean)
    .map(part)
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

/** What a slot says in place of its picture. */
function slotStatus(item: SlotMedia | undefined, t: Translator) {
  if (!item)
    return t("sellMedia.notProvided", { defaultValue: "Not provided" });
  if (item.state === "rejected")
    return t("sellMedia.notAccepted", { defaultValue: "Not accepted" });
  return item.state === "ready"
    ? ""
    : t("sellMedia.notReady", { defaultValue: "Not ready" });
}

/** One of the seller's own files on their sale. */
function SellerMediaCard({
  title,
  kind,
  item,
}: {
  title: string;
  kind: "image" | "video";
  item: SlotMedia;
}) {
  const { t, locale } = useI18n("submissions");
  const titleId = useId();
  const ready = item.state === "ready";
  const status = slotStatus(item, t);
  const meta = ready ? mediaMeta(item, locale) : "";
  return (
    <article
      className="media-slot sell-media-card"
      data-phase={ready ? "ready" : item.state}
      aria-labelledby={titleId}
    >
      <header className="media-slot-head">
        <strong id={titleId}>{title}</strong>
      </header>
      <div className="media-slot-preview">
        {ready && item.kind === "image" ? (
          <GrantedPicture
            id={item.id}
            admin={false}
            alt={t("sellMedia.sellerPicture", {
              defaultValue: "{{title}} — seller picture",
              title,
            })}
          />
        ) : (
          <span className="media-slot-placeholder">
            <MediaGlyph kind={item.state === "rejected" ? "warning" : kind} />
          </span>
        )}
        {ready && item.kind === "video" && (
          <>
            <span className="media-slot-play" aria-hidden="true">
              <MediaGlyph kind="play" />
            </span>
            {item.duration_ms ? (
              <span className="media-slot-chips">
                <span className="media-slot-chip">
                  {formatDuration(item.duration_ms, locale)}
                </span>
              </span>
            ) : null}
          </>
        )}
      </div>
      {(status || meta) && (
        <p className="media-slot-status">
          {status && <span className="media-slot-text">{status}</span>}
          {meta && <span className="media-slot-detail">{meta}</span>}
        </p>
      )}
    </article>
  );
}

/** One of the seller's files for staff: a small tile that opens the viewer,
    its name and its download (boards AdmSubmission and AdmAccount). */
function SellerTile({
  title,
  kind,
  item,
  view,
}: {
  title: string;
  kind: "image" | "video";
  item: SlotMedia | undefined;
  view: (item: SlotMedia, opener: HTMLElement) => void;
}) {
  const { t, locale } = useI18n("submissions");
  const titleId = useId();
  const file = item?.state === "ready" ? item : undefined;
  return (
    <article className="seller-tile" aria-labelledby={titleId}>
      {file ? (
        <button
          type="button"
          className="seller-tile-art"
          aria-label={t("sellMedia.viewTitle", {
            defaultValue: "View {{title}}",
            title,
          })}
          aria-haspopup="dialog"
          onClick={(event) => {
            view(file, event.currentTarget);
          }}
        >
          {file.kind === "image" ? (
            <GrantedPicture id={file.id} admin alt="" />
          ) : (
            <MediaGlyph kind="play" />
          )}
        </button>
      ) : (
        <span className="seller-tile-art">
          <MediaGlyph kind={item?.state === "rejected" ? "warning" : kind} />
        </span>
      )}
      <div className="seller-tile-foot">
        <p className="staff-cell">
          <span id={titleId} className="staff-small">
            {title}
          </span>
          <span className="seller-tile-meta">
            {file ? mediaMeta(file, locale) : slotStatus(item, t)}
          </span>
        </p>
        {file && (
          <MediaDownload
            icon
            name={t("sellMedia.downloadTitle", {
              defaultValue: "Download {{title}}",
              title,
            })}
            grant={() => sellerDownload(file)}
          />
        )}
      </div>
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
  const { t } = useI18n("submissions");
  if (item.state === "ready" && item.kind === "image")
    return (
      <GrantedPicture
        id={item.id}
        admin
        alt={t("sellMedia.replacedSellerPicture", {
          defaultValue: "{{title}} — replaced seller picture",
          title,
        })}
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
  const { t, formatNumber } = useI18n("submissions");
  if (!items.length) return null;
  return (
    <Disclosure
      className="sell-replaced media-disclosure"
      summary={t("sellMedia.replacedFiles", {
        defaultValue: "Replaced files ({{amount}})",
        amount: formatNumber(items.length),
      })}
    >
      <ul className="sell-replaced-list">
        {items.map((item) => {
          const title = slotTitle(item.slot, t);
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
                <span className="media-slot-tag">
                  {t("sellMedia.replaced", { defaultValue: "Replaced" })}
                </span>
                {!ready && (
                  <span className="sell-replaced-state">
                    {item.state === "rejected"
                      ? t("sellMedia.notAccepted", {
                          defaultValue: "Not accepted",
                        })
                      : t("sellMedia.notReady", { defaultValue: "Not ready" })}
                  </span>
                )}
              </span>
              {ready && (
                <span className="sell-replaced-actions">
                  <button
                    type="button"
                    className="media-slot-action"
                    aria-label={t("sellMedia.viewReplaced", {
                      defaultValue: "View {{title}} (replaced)",
                      title,
                    })}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      view(item, event.currentTarget);
                    }}
                  >
                    {t("sellMedia.view", { defaultValue: "View" })}
                  </button>
                  <MediaDownload
                    name={t("sellMedia.downloadReplaced", {
                      defaultValue: "Download {{title}} (replaced)",
                      title,
                    })}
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
  viewerLabel,
}: {
  media: readonly SlotMedia[];
  /** Used in viewer names, e.g. the submission title. */
  title: string;
  /** Viewer dialog name; defaults to "{title} seller media". */
  viewerLabel?: string | undefined;
}) {
  const { t, locale } = useI18n("submissions");
  const viewer = useMediaViewer();
  const [items, setItems] = useState<ViewerItem[]>([]);
  const [error, setError] = useState<unknown>(null);
  const current = localizedSellSlots(t, locale).map((slot) => ({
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
          const label = item.current
            ? t("sellMedia.currentFileLabel", {
                defaultValue: "{{title}} — {{slot}}",
                title,
                slot: slotTitle(item.slot, t),
              })
            : t("sellMedia.replacedFileLabel", {
                defaultValue: "{{title}} — {{slot}} (replaced)",
                title,
                slot: slotTitle(item.slot, t),
              });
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
      <div className="seller-tiles">
        {current.map(({ slot, item }) => (
          <SellerTile
            key={slot.key}
            title={slot.title}
            kind={slot.kind}
            item={item}
            view={(file, opener) => {
              void view(file, opener);
            }}
          />
        ))}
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
        label={
          viewerLabel ??
          t("sellMedia.sellerMediaTitle", {
            defaultValue: "{{title}} seller media",
            title,
          })
        }
      />
    </>
  );
}

/** Compact dashed card for a read-only slot without a file. */
function EmptySlot({ title }: { title: string }) {
  const { t } = useI18n("submissions");
  return (
    <article className="sell-media-empty" aria-label={title}>
      <strong>{title}</strong>
      <span>
        {t("sellMedia.notProvided", { defaultValue: "Not provided" })}
      </span>
    </article>
  );
}

/** Current seller files provided, excluding replaced ones (R1-06 count). */
export function providedCount(media: readonly SlotMedia[]) {
  return sellSlots.filter((slot) => currentMedia(media, slot.key)).length;
}

/** Seller's own view-only slots on the account sale record (UX §2.7). */
export function SellerMediaSummary({ value }: { value: Submission }) {
  const { t, locale } = useI18n("submissions");
  const legacy = useLegacyScreenshots(value.conversation_id, false);
  return (
    <section
      className="sell-media-summary"
      aria-label={t("sellMedia.photosVideo", {
        defaultValue: "Photos & video",
      })}
    >
      <h3 className="subsection-heading">
        {t("sellMedia.photosVideo", { defaultValue: "Photos & video" })}
      </h3>
      {legacy && (
        <p className="quiet">
          {t("sellMedia.earlierScreenshotsStayInMessages", {
            defaultValue: "Earlier screenshots stay in Messages.",
          })}
        </p>
      )}
      <div className="sell-media-grid">
        {localizedSellSlots(t, locale).map((slot) => {
          const item = currentMedia(value.media, slot.key);
          // R2-09: empty read-only slots use the compact dashed card.
          return item ? (
            <SellerMediaCard
              key={slot.key}
              title={slot.title}
              kind={slot.kind}
              item={item}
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
  const { t } = useI18n("submissions");
  const headingId = useId();
  const draft = value.submission.state === "draft";
  // Unsubmitted drafts stay private: their conversation is not read.
  const legacy = useLegacyScreenshots(draft ? "" : value.conversation_id, true);
  if (draft) return null;
  return (
    <section className="sell-media-admin" aria-labelledby={headingId}>
      <h3 id={headingId} className="staff-h4">
        {t("sellMedia.sellerMedia", { defaultValue: "Seller media" })}
      </h3>
      {legacy && (
        <p className="staff-small staff-subtle">
          {t("sellMedia.earlierScreenshotsAreInMessages", {
            defaultValue: "Earlier screenshots are in Messages.",
          })}
        </p>
      )}
      <SellerMediaSet media={value.media} title={value.submission.title} />
    </section>
  );
}
