import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { playsEverywhere, videoViewSchema } from "../media/video-model";
import "./artwork.css";

/** What staff editors know about a referenced staff video. */
export type StaffVideoInfo = {
  id: string;
  /** Server state; "missing" when the video no longer exists. */
  state: string;
  durationMs: number;
  codec: string;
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
  const skip = !id || known?.id === id;
  useEffect(() => {
    if (skip) return;
    let active = true;
    get(`/admin/media/videos/${encodeURIComponent(id)}/status`, videoViewSchema)
      .then((view) => {
        if (active)
          setInfo({
            id,
            state: view.state,
            durationMs: view.duration_ms,
            codec: view.video_codec,
          });
      })
      .catch(() => {
        // State stays unknown; the server repeats every check on save/publish.
      });
    return () => {
      active = false;
    };
  }, [id, skip]);
  if (!id) return null;
  if (known?.id === id) return known;
  return info?.id === id ? info : null;
}

/** Staff codec note shown inside the video card (MEDIA202 R1-10). */
export const CODEC_WARNING =
  "Not H.264 — some browsers can’t play it. Upload an H.264 MP4.";

/** The codec note for a known non-H.264 video; undefined otherwise. */
export function codecWarning(codec: string | undefined): string | undefined {
  return codec === undefined || playsEverywhere(codec)
    ? undefined
    : CODEC_WARNING;
}

/** Standalone staff warning (MEDIA202 reconciliation 6). */
export function VideoCodecWarning({ codec }: { codec: string | undefined }) {
  const warning = codecWarning(codec);
  if (!warning) return null;
  return <p className="media-codec-warning">{warning}</p>;
}
