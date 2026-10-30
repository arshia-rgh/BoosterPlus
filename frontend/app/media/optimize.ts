import { PUBLIC_VIDEO_ADVISED_BPS } from "./video-model";

/**
 * MEDIA211: public (listing/news) videos are converted in the staff browser
 * before upload, because they stream from the origin without a video CDN or
 * server transcoding. Target: at most 1280×720 in display orientation, H.264
 * at about 2 Mbit/s, the index first ("fast start") and no metadata tags.
 * AAC audio is copied unchanged; other audio is encoded to AAC only where the
 * browser can. Anything unsupported keeps the original file (staff then see
 * the streaming note), and an aborted upload stays aborted.
 */
export const OPTIMIZED_VIDEO_BPS = 2_000_000;
const LONG_SIDE = 1280;
const SHORT_SIDE = 720;

const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);

/** Display size scaled to fit 1280×720 in either orientation. */
export function optimizedSize(width: number, height: number) {
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  const scale = Math.min(1, LONG_SIDE / long, SHORT_SIDE / short);
  return { width: even(width * scale), height: even(height * scale) };
}

/** True when the top-level boxes put the index (moov) after the media (mdat). */
export async function moovAfterMdat(file: Blob): Promise<boolean> {
  let offset = 0;
  for (let boxes = 0; boxes < 32 && offset + 16 <= file.size; boxes++) {
    const head = new DataView(
      await file.slice(offset, offset + 16).arrayBuffer(),
    );
    const type = String.fromCharCode(
      head.getUint8(4),
      head.getUint8(5),
      head.getUint8(6),
      head.getUint8(7),
    );
    if (type === "moov") return false;
    if (type === "mdat") return true;
    let size = head.getUint32(0);
    if (size === 1) size = Number(head.getBigUint64(8));
    if (size < 8) return false;
    offset += size;
  }
  return false;
}

/** Light enough already: no re-encode (and no quality loss). */
export function alreadyLight(
  size: number,
  seconds: number,
  width: number,
  height: number,
) {
  return (
    seconds > 0 &&
    (size * 8) / seconds <= PUBLIC_VIDEO_ADVISED_BPS &&
    Math.max(width, height) <= 1920
  );
}

export async function optimizeVideo(
  file: File,
  signal: AbortSignal,
  progress: (percent: number) => void,
): Promise<File | null> {
  // A function read, not a narrowed property: abort may happen while awaiting.
  const stopped = () => signal.aborted;
  if (typeof VideoEncoder === "undefined" || stopped()) return null;
  const mb = await import("mediabunny");
  const input = new mb.Input({
    source: new mb.BlobSource(file),
    formats: [mb.MP4, mb.QTFF],
  });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) return null;
    const audio = await input.getPrimaryAudioTrack();
    const seconds = await input.computeDuration();
    const displayWidth = await video.getDisplayWidth();
    const displayHeight = await video.getDisplayHeight();
    // HDR (HLG/PQ) would become washed-out 8-bit SDR without tone mapping, so
    // it keeps the original and its staff notes (M211-E-14).
    if (!(seconds > 0) || (await video.hasHighDynamicRange())) return null;
    const light = alreadyLight(file.size, seconds, displayWidth, displayHeight);
    // A light file is only re-packaged with its index first (M211-E-16).
    if (light && !(await moovAfterMdat(file))) return null;
    const { width, height } = optimizedSize(displayWidth, displayHeight);
    const audioCodec = audio ? await audio.getCodec() : null;
    if (
      (!light &&
        !(await mb.canEncodeVideo("avc", {
          width,
          height,
          bitrate: OPTIMIZED_VIDEO_BPS,
        }))) ||
      (audio && audioCodec !== "aac" && !(await mb.canEncodeAudio("aac")))
    )
      return null;
    const output = new mb.Output({
      format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
      target: new mb.BufferTarget(),
    });
    const conversion = await mb.Conversion.init({
      input,
      output,
      tracks: "primary",
      // Light files copy their packets; others re-encode with a key frame
      // every 2 s so seeking stays responsive (M211-E-17).
      video: light
        ? {}
        : {
            codec: "avc",
            width,
            height,
            fit: "contain",
            quality: new mb.Quality({ bitrate: OPTIMIZED_VIDEO_BPS }),
            keyFrameInterval: 2,
            forceTranscode: true,
          },
      audio: { codec: "aac" },
      tags: {},
      showWarnings: false,
    });
    const kept = conversion.utilizedTracks;
    if (
      !conversion.isValid ||
      !kept.includes(video) ||
      (audio !== null && !kept.includes(audio))
    )
      return null;
    if (stopped()) return null;
    conversion.onProgress = (value) => {
      progress(Math.min(99, Math.floor(value * 100)));
    };
    const cancel = () => {
      void conversion.cancel();
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      await conversion.execute();
    } finally {
      signal.removeEventListener("abort", cancel);
    }
    const buffer = output.target.buffer;
    // A re-encode must shrink; a fast-start re-package may only add its index.
    const limit = light ? file.size + 65_536 : file.size - 1;
    if (!buffer || buffer.byteLength > limit) return null;
    return new File([buffer], file.name.replace(/\.[^./]*$/, "") + ".mp4", {
      type: "video/mp4",
      lastModified: file.lastModified,
    });
  } catch (cause) {
    if (stopped()) throw cause;
    // Unsupported or damaged input: upload the original; the server checks it.
    return null;
  } finally {
    input.dispose();
  }
}
