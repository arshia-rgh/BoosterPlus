import { useI18n } from "../i18n/provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { post } from "../identity/api";
import { activePortal, type Portal } from "../identity/portal";
import { formatDuration, grantSchema, type VideoPurpose } from "./video-model";
import { videoBase } from "./video-upload";
import { documentMediaOrigin, mediaURL } from "./origin";
import { Icon } from "../ui/icon";
import "./download.css";
import { ButtonLabels } from "../ui/primitives";

/** Signed private picture download (existing one-minute attachment grant). */
export async function imageGrant(id: string, admin = true): Promise<string> {
  const scope = admin ? "/admin" : "";
  const { url } = await post(
    `${scope}/media/${encodeURIComponent(id)}/grant`,
    {},
    grantSchema,
  );
  if (
    !url.startsWith(`/api/v1${scope}/media/${encodeURIComponent(id)}/content?`)
  )
    throw new Error("Unexpected download address");
  return url;
}

/**
 * Signed private video URL (15 minutes, HTTP Range). `preview` plays inline;
 * `download` is an attachment. Seller-owned videos use the customer routes.
 */
export async function videoGrant(
  id: string,
  action: "preview" | "download",
  purpose: VideoPurpose | "admin" = "admin",
  portal: Portal = activePortal(),
): Promise<string> {
  const base = purpose === "admin" ? "/admin/media/videos" : videoBase(purpose);
  const path = `${base}/${encodeURIComponent(id)}`;
  const { url, stream } = await post(
    `${path}/${action}`,
    {},
    grantSchema,
    portal,
  );
  if (!url.startsWith(`/api/v1${path}/content?`))
    throw new Error("Unexpected video address");
  // Customer video bytes go through the DNS-only media host when configured.
  const origin = purpose === "admin" ? null : documentMediaOrigin();
  if (origin && stream) {
    if (!stream.startsWith(`/api/v1${path}/stream?`))
      throw new Error("Unexpected video address");
    return mediaURL(stream, origin);
  }
  return url;
}

/** Starts a same-origin attachment download without leaving the page. */
function startDownload(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "";
  link.rel = "noreferrer";
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
}

export type MediaDownloadProps = {
  /** Resolves a signed attachment URL (see `imageGrant` / `videoGrant`). */
  grant: () => Promise<string>;
  /** Visible text; defaults to "Download". */
  label?: string;
  /** Accessible name when several downloads share a page, e.g. "Download Profile". */
  name?: string;
  className?: string;
  /** Only an icon, named by `name`: for small tiles. */
  icon?: boolean;
};

/** One click: request a grant, then download immediately (UX §4.1). */
export function MediaDownload({
  grant,
  label,
  name,
  className,
  icon = false,
}: MediaDownloadProps) {
  const { t } = useI18n("media");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const download = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    try {
      const url = await grant();
      if (!mounted.current) return;
      startDownload(url);
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [grant]);
  const face = icon ? (
    <Icon name="tray-arrow-down" size="sm" />
  ) : (
    <span className="busy-text">
      <ButtonLabels
        busy={busy}
        busyLabel={t("media:copy.preparing", { defaultValue: "Preparing…" })}
      >
        {label ?? t("media:download.download", { defaultValue: "Download" })}
      </ButtonLabels>
    </span>
  );
  return (
    <span className={`media-download ${className ?? ""}`.trim()}>
      <button
        type="button"
        className={icon ? "icon-button" : "media-download-button"}
        aria-label={busy && !icon ? undefined : name}
        aria-busy={busy || undefined}
        // Busy stays focusable and ignores presses (#681).
        aria-disabled={busy || undefined}
        onClick={() => {
          if (!busy) void download();
        }}
      >
        {face}
      </button>
      {failed && (
        <span className="media-download-error" role="alert">
          {t("download.downloadFailedTryAgain", {
            defaultValue: "Download failed. Try again.",
          })}
        </span>
      )}
    </span>
  );
}

export type PrivateVideoProps = {
  /** Video id. */
  id: string;
  /** Accessible name, e.g. "Video of Elite and higher skins — seller video". */
  label: string;
  /** Route family: "admin" (default) or the seller's own video ("seller"). */
  scope?: "admin" | "seller";
  durationMs?: number | undefined;
  className?: string;
};

const GRANT_LIFETIME = 14 * 60 * 1000;

/**
 * Inline player for a private video. Obtains a 15-minute preview grant and
 * renews it on expiry or error, resuming at the current time.
 */
export function PrivateVideo({
  id,
  label,
  scope = "admin",
  durationMs,
  className,
}: PrivateVideoProps) {
  const { t, locale } = useI18n("media");
  const ref = useRef<HTMLVideoElement>(null);
  const [source, setSource] = useState<{
    id: string;
    url: string;
    at: number;
  }>();
  const [failed, setFailed] = useState("");
  const [attempt, setAttempt] = useState(0);
  const resume = useRef<{ time: number; playing: boolean } | null>(null);
  const renewals = useRef(0);
  const purpose = scope === "admin" ? "admin" : "seller";

  useEffect(() => {
    let active = true;
    videoGrant(id, "preview", purpose)
      .then((url) => {
        if (active) setSource({ id, url, at: Date.now() });
      })
      .catch(() => {
        if (active) setFailed(id);
      });
    return () => {
      active = false;
    };
  }, [id, purpose, attempt]);

  function renew(playing: boolean) {
    const element = ref.current;
    resume.current = {
      time: element?.currentTime ?? 0,
      playing,
    };
    renewals.current++;
    setAttempt((value) => value + 1);
  }

  const current = source?.id === id ? source : undefined;
  if (failed === id)
    return (
      <div className={`private-video-failure ${className ?? ""}`.trim()}>
        <p>
          {t("download.videoCanTPlayHere", {
            defaultValue: "Video can’t play here.",
          })}
        </p>
        <button
          type="button"
          className="media-download-button"
          onClick={() => {
            renewals.current = 0;
            setFailed("");
            setAttempt((value) => value + 1);
          }}
        >
          {t("download.tryAgain", { defaultValue: "Try again" })}
        </button>
      </div>
    );
  return (
    <span className={`private-video ${className ?? ""}`.trim()}>
      {current ? (
        // eslint-disable-next-line jsx-a11y/media-has-caption -- MEDIA202 UX §10: seller/staff videos have no captions; the label and listing description are the text alternative.
        <video
          key={current.url}
          ref={ref}
          src={current.url}
          aria-label={label}
          controls
          playsInline
          preload="metadata"
          onPlay={(event) => {
            // A grant close to expiry is renewed before long playback starts.
            if (Date.now() - current.at > GRANT_LIFETIME)
              renew(!event.currentTarget.paused);
          }}
          onError={(event) => {
            if (renewals.current < 2) renew(!event.currentTarget.paused);
            else setFailed(id);
          }}
          onPlaying={() => {
            renewals.current = 0;
          }}
          onLoadedMetadata={(event) => {
            const state = resume.current;
            resume.current = null;
            if (!state) return;
            const element = event.currentTarget;
            if (state.time > 0) element.currentTime = state.time;
            if (state.playing) void element.play().catch(() => undefined);
          }}
        />
      ) : (
        <span className="private-video-loading" aria-hidden="true" />
      )}
      {durationMs ? (
        <span className="private-video-duration">
          {formatDuration(durationMs, locale)}
        </span>
      ) : null}
    </span>
  );
}
