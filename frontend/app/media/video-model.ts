import { z } from "../validation";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";

/** MEDIA202 shared limits. The server enforces the same values independently. */
export const PIC_MB = 4;
export const PIC_BYTES = PIC_MB * 1024 * 1024;
export const VID_MB = 256;
export const VID_BYTES = VID_MB * 1024 * 1024;
export const VID_MIN = 10;
export const VID_MAX_MS = VID_MIN * 60 * 1000;
/** One chunk is exactly 4 MiB except the last, matching the server's `MaxBytes`. */
export const CHUNK_BYTES = 4 * 1024 * 1024;
/** Hours an unfinished upload may be continued by re-choosing the same file. */
export const RESUME_H = { seller: 24, staff: 168 } as const;

export const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const VIDEO_TYPES = ["video/mp4", "video/quicktime"] as const;
export type VideoContentType = (typeof VIDEO_TYPES)[number];
export type VideoPurpose = "seller" | "listing" | "news";

export const videoStates = [
  "pending",
  "processing",
  "ready",
  "rejected",
  "scan_failed",
] as const;
export type VideoState = (typeof videoStates)[number];

/** Server lifecycle view. It never carries object keys, checksums or scanner details. */
export const videoViewSchema = z.object({
  id: z.string().min(1),
  purpose: z.enum(["seller", "listing", "news"]),
  state: z.enum(videoStates),
  progress: z.number().min(0).max(100).default(0),
  missing: z.array(z.number().int().nonnegative()).optional(),
  reject_code: z.string().default(""),
  size: z.number().int().nonnegative().default(0),
  content_type: z.string().default(""),
  container: z.string().default(""),
  duration_ms: z.number().int().nonnegative().default(0),
  width: z.number().int().nonnegative().default(0),
  height: z.number().int().nonnegative().default(0),
  video_codec: z.string().default(""),
  expires_at: z.string().default(""),
});
export type VideoView = z.infer<typeof videoViewSchema>;

export const slotKeys = ["profile", "seasons", "other", "video"] as const;
export type SlotKey = (typeof slotKeys)[number];

/** One seller upload bound to a submission slot (`View.Media`). */
export const slotMediaSchema = z.object({
  slot: z.enum(slotKeys),
  kind: z.enum(["image", "video"]),
  id: z.string().min(1),
  current: z.boolean().default(true),
  state: z.string(),
  size: z.number().int().nonnegative().default(0),
  content_type: z.string().default(""),
  bound_at: z.string().default(""),
  duration_ms: z.number().int().nonnegative().optional(),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
});
export type SlotMedia = z.infer<typeof slotMediaSchema>;

export const publicVideoURL = /^\/api\/v1\/videos\/[0-9a-f-]{36}$/;
/** Public listing/news video. The URL is always the same-origin public stream. */
export const publicVideoSchema = z.object({
  url: z.string().regex(publicVideoURL),
  duration_ms: z.number().int().nonnegative().default(0),
  width: z.number().int().nonnegative().default(0),
  height: z.number().int().nonnegative().default(0),
});
export type PublicVideo = z.infer<typeof publicVideoSchema>;

/** Signed private content URL returned by preview/download actions. */
export const grantSchema = z.object({
  url: z.string().min(1),
  /** Customer grants: cookieless form for the media host (MEDIA211). */
  stream: z.string().min(1).optional(),
});

/** Plain reasons for server reject codes; scanner names are never shown. */
const rejectMessages = new Map<string, string>([
  ["format", "Unsupported or damaged file."],
  ["tracks", "Unsupported or damaged file."],
  ["encrypted", "Unsupported or damaged file."],
  ["integrity", "Unsupported or damaged file."],
  ["size", "Too large."],
  ["too_large", "Too large."],
  ["duration", "Too long."],
  ["rejected", "Failed the safety check."],
  ["expired", "Upload didn't finish in time."],
]);
export function rejectMessage(
  code: string | undefined,
  t: Translator = createTranslator(),
): string {
  const key =
    code === "size" || code === "too_large"
      ? "size"
      : code === "duration"
        ? "duration"
        : code === "rejected"
          ? "rejected"
          : code === "expired"
            ? "expired"
            : "format";
  return t(`media:reject.${key}`, {
    defaultValue:
      (code ? rejectMessages.get(code) : undefined) ??
      "Unsupported or damaged file.",
  });
}

/**
 * MEDIA211 staff warning levels for public videos (bits/s). Public videos
 * stream from the origin without a video CDN; the owner chose warnings only,
 * so neither level blocks publication.
 */
export const PUBLIC_VIDEO_ADVISED_BPS = 2_500_000;
export const PUBLIC_VIDEO_MAX_BPS = 5_000_000;

/** Whole-file average in bits per second; 0 while size or length is unknown. */
export function averageBitrate(size: number, durationMs: number): number {
  return size > 0 && durationMs > 0
    ? Math.floor((size * 8000) / durationMs)
    : 0;
}

/** Staff warning: public videos play everywhere only as H.264. */
export function playsEverywhere(codec: string): boolean {
  return codec === "" || codec === "avc1" || codec === "avc3";
}

/** "182 MB" style sizes (decimal places only below 10 MB). */
export function formatMB(bytes: number, locale: Locale = "en"): string {
  const value = Math.max(0, bytes) / (1024 * 1024);
  if (locale !== "en")
    return new Intl.NumberFormat(locale, {
      style: "unit",
      unit: "megabyte",
      maximumFractionDigits: value < 10 ? 1 : 0,
    }).format(value > 0 && value < 0.1 ? 0.1 : value);
  if (value > 0 && value < 0.1) return "0.1 MB";
  return `${value < 10 ? value.toFixed(1).replace(/\.0$/, "") : String(Math.round(value))} MB`;
}

/**
 * Upload progress, "76 of 182 MB" / "5.3 of 12.5 MB" (UX §3): one unit, and a
 * decimal below 100 MB so the sent amount visibly moves.
 */
export function formatProgressMB(
  sent: number,
  total: number,
  t: Translator = createTranslator(),
  locale: Locale = "en",
): string {
  const amount = (bytes: number) => {
    const value = Math.max(0, bytes) / (1024 * 1024);
    if (locale !== "en")
      return new Intl.NumberFormat(locale, {
        maximumFractionDigits: value < 100 ? 1 : 0,
      }).format(value > 0 && value < 0.1 ? 0.1 : value);
    if (value > 0 && value < 0.1) return "0.1";
    return value < 100
      ? value.toFixed(1).replace(/\.0$/, "")
      : String(Math.round(value));
  };
  return t("media:progressMB", {
    defaultValue: "{{sent}} of {{total}} MB",
    sent: amount(sent),
    total: amount(total),
  });
}

/** "2:41" or "1:02:03" from milliseconds. */
export function formatDuration(ms: number, locale: Locale = "en"): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  if (locale !== "en") {
    const number = (value: number, digits = 1) =>
      new Intl.NumberFormat(locale, {
        useGrouping: false,
        minimumIntegerDigits: digits,
      }).format(value);
    return hours > 0
      ? `${number(hours)}:${number(minutes, 2)}:${number(total % 60, 2)}`
      : `${number(minutes)}:${number(total % 60, 2)}`;
  }
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${String(minutes)}:${seconds}`;
}

/** Chunk count and byte range for a file of `size` bytes. */
export function chunkCount(size: number): number {
  return Math.ceil(size / CHUNK_BYTES);
}
export function chunkRange(size: number, index: number): [number, number] {
  const start = index * CHUNK_BYTES;
  return [start, Math.min(size, start + CHUNK_BYTES)];
}

/** Allowlisted ISO-BMFF brands (major or compatible), mirrored from the server. */
export const videoBrands = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "qt  ",
  "M4V ",
  "M4VH",
  "M4VP",
  "MSNV",
  "dash",
]);

/**
 * Inspect only the first bytes of a file: `ftyp` at offset 4 and an allowlisted
 * major or compatible brand. Returns the container type to declare, or null.
 */
export function sniffVideo(head: Uint8Array): VideoContentType | null {
  if (head.length < 12) return null;
  const text = (from: number) =>
    String.fromCharCode(
      head.at(from) ?? 0,
      head.at(from + 1) ?? 0,
      head.at(from + 2) ?? 0,
      head.at(from + 3) ?? 0,
    );
  if (text(4) !== "ftyp") return null;
  const size =
    ((head.at(0) ?? 0) << 24) |
    ((head.at(1) ?? 0) << 16) |
    ((head.at(2) ?? 0) << 8) |
    (head.at(3) ?? 0);
  const major = text(8);
  const brands = [major];
  // Compatible brands follow the minor version (offset 16) inside the ftyp box.
  const end = Math.min(head.length, size > 16 ? size : head.length);
  for (let offset = 16; offset + 4 <= end; offset += 4)
    brands.push(text(offset));
  if (!brands.some((brand) => videoBrands.has(brand))) return null;
  return major === "qt  " ? "video/quicktime" : "video/mp4";
}
