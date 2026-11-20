import { useEffect, useState } from "react";
import { useI18n } from "../i18n/provider";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import { get } from "../identity/api";
import {
  averageBitrate,
  playsEverywhere,
  PUBLIC_VIDEO_ADVISED_BPS,
  PUBLIC_VIDEO_MAX_BPS,
  videoViewSchema,
} from "../media/video-model";
import "./artwork.css";

/** What staff editors know about a referenced staff video. */
export type StaffVideoInfo = {
  id: string;
  /** Server state; "missing" when the video no longer exists. */
  state: string;
  durationMs: number;
  codec: string;
  /** Stored bytes; with the length it gives the streaming bitrate. */
  size: number;
};

/**
 * Reads a staff (listing/news) video's processing state and codec once per id.
 * `known` (e.g. a listing read's video summary) skips the request.
 */
export function useStaffVideo(
  id: string,
  known?: StaffVideoInfo | null,
): StaffVideoInfo | null {
  const [info, setInfo] = useState<StaffVideoInfo | null>(null);
  // A known summary that is still being processed is re-read too, so its
  // length (and streaming note) appears without a reload (M211-E-05).
  const settled =
    known?.id === id &&
    !["pending", "queued", "processing"].includes(known.state);
  const skip = !id || settled;
  useEffect(() => {
    if (skip) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Length and codec are known only after checking, so a still-processing
    // video is re-read a bounded number of times (MEDIA211).
    const read = (left: number) => {
      get(
        `/admin/media/videos/${encodeURIComponent(id)}/status`,
        videoViewSchema,
      )
        .then((view) => {
          if (!active) return;
          setInfo({
            id,
            state: view.state,
            durationMs: view.duration_ms,
            codec: view.video_codec,
            size: view.size,
          });
          if (
            left > 0 &&
            (view.state === "pending" || view.state === "processing")
          )
            timer = setTimeout(() => {
              read(left - 1);
            }, 3000);
        })
        .catch(() => {
          // State stays unknown; the server repeats every check on save/publish.
        });
    };
    read(100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, skip]);
  if (!id) return null;
  if (info?.id === id) return info;
  return known?.id === id ? known : null;
}

/** Staff codec note shown inside the video card (MEDIA202 R1-10). */
export const CODEC_WARNING =
  "This video isn’t H.264, so some browsers can’t play it. Upload an H.264 MP4.";

/** The codec note for a known non-H.264 video; undefined otherwise. */
export function codecWarning(
  codec: string | undefined,
  t: Translator = createTranslator(),
): string | undefined {
  return codec === undefined || playsEverywhere(codec)
    ? undefined
    : t("artwork:video.codecWarning", { defaultValue: CODEC_WARNING });
}

/** Streaming note for a public video's whole-file average, if any (MEDIA211). */
export function bitrateWarning(
  info:
    Pick<StaffVideoInfo, "size" | "durationMs" | "state"> | null | undefined,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string | undefined {
  // A checked video whose length can’t be read can’t be judged at all.
  if (info?.state === "ready" && info.durationMs <= 0)
    return t("artwork:video.unknownDuration", {
      defaultValue:
        "This video’s length can’t be read, so customers may not be able to play it. Export it as a standard MP4 and upload it again.",
    });
  const rate = info ? averageBitrate(info.size, info.durationMs) : 0;
  const mbps = new Intl.NumberFormat(locale, { useGrouping: false }).format(
    Math.max(1, Math.round(rate / 1_000_000)),
  );
  if (rate > PUBLIC_VIDEO_MAX_BPS)
    return t("artwork:video.tooHeavy", {
      defaultValue:
        "At about {{mbps}} Mbit/s, this video needs a faster connection than many customers have. Export it at 720p and about 2 Mbit/s, then upload it again.",
      mbps,
    });
  if (rate > PUBLIC_VIDEO_ADVISED_BPS)
    return t("artwork:video.buffering", {
      defaultValue:
        "At about {{mbps}} Mbit/s, this video may buffer on slower connections. For more reliable playback, use 720p at about 2 Mbit/s.",
      mbps,
    });
  return undefined;
}

/** Every staff note for a referenced public video, codec first. */
export function videoWarning(
  info: StaffVideoInfo | null | undefined,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string | undefined {
  const notes = [
    codecWarning(info?.codec, t),
    bitrateWarning(info, t, locale),
  ].filter((note): note is string => Boolean(note));
  return notes.length ? notes.join(" ") : undefined;
}

/** Standalone staff warning (MEDIA202 reconciliation 6). */
export function VideoCodecWarning({ codec }: { codec: string | undefined }) {
  const { t } = useI18n("artwork");
  const warning = codecWarning(codec, t);
  if (!warning) return null;
  return <p className="media-codec-warning">{warning}</p>;
}
