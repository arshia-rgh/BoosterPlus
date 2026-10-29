import { describe, expect, it } from "vitest";
import {
  CHUNK_BYTES,
  chunkCount,
  chunkRange,
  formatDuration,
  formatMB,
  formatProgressMB,
  playsEverywhere,
  publicVideoSchema,
  rejectMessage,
  sniffVideo,
  videoViewSchema,
} from "./video-model";

function ftyp(major: string, compatible: string[] = []) {
  const size = 16 + compatible.length * 4;
  const bytes = new Uint8Array(64);
  bytes.set([0, 0, 0, size]);
  bytes.set(new TextEncoder().encode("ftyp" + major + "\0\0\0\0"), 4);
  compatible.forEach((brand, index) => {
    bytes.set(new TextEncoder().encode(brand), 16 + index * 4);
  });
  return bytes;
}

describe("video model", () => {
  it("accepts allowlisted MP4 and QuickTime brands from the first bytes", () => {
    expect(sniffVideo(ftyp("isom", ["mp41"]))).toBe("video/mp4");
    expect(sniffVideo(ftyp("qt  "))).toBe("video/quicktime");
    // A compatible allowlisted brand is enough.
    expect(sniffVideo(ftyp("abcd", ["mp42"]))).toBe("video/mp4");
  });
  it("rejects non-video headers and image-only brands", () => {
    expect(sniffVideo(ftyp("heic", ["mif1"]))).toBeNull();
    expect(sniffVideo(new TextEncoder().encode("GIF89a........"))).toBeNull();
    expect(sniffVideo(new Uint8Array(4))).toBeNull();
  });
  it("splits files into exact 4 MiB chunks with a shorter last chunk", () => {
    const size = CHUNK_BYTES * 2 + 5;
    expect(chunkCount(size)).toBe(3);
    expect(chunkRange(size, 0)).toEqual([0, CHUNK_BYTES]);
    expect(chunkRange(size, 2)).toEqual([CHUNK_BYTES * 2, size]);
    expect(chunkCount(256 * 1024 * 1024)).toBe(64);
  });
  it("formats sizes and durations plainly", () => {
    expect(formatMB(182 * 1024 * 1024)).toBe("182 MB");
    expect(formatMB(1.25 * 1024 * 1024)).toBe("1.3 MB");
    expect(formatMB(1024)).toBe("0.1 MB");
    expect(formatMB(0)).toBe("0 MB");
    expect(formatProgressMB(76 * 1024 * 1024, 182 * 1024 * 1024)).toBe(
      "76 of 182 MB",
    );
    expect(formatProgressMB(5.3 * 1024 * 1024, 12.5 * 1024 * 1024)).toBe(
      "5.3 of 12.5 MB",
    );
    expect(formatProgressMB(0, 1024)).toBe("0 of 0.1 MB");
    expect(formatDuration(161000)).toBe("2:41");
    expect(formatDuration(3723000)).toBe("1:02:03");
    expect(formatDuration(0)).toBe("0:00");
  });
  it("maps reject codes to plain reasons without provider details", () => {
    expect(rejectMessage("format")).toBe("Unsupported or damaged file.");
    expect(rejectMessage("duration")).toBe("Too long.");
    expect(rejectMessage("rejected")).toBe("Failed the safety check.");
    expect(rejectMessage("clamd-signature")).toBe(
      "Unsupported or damaged file.",
    );
    expect(rejectMessage("")).toBe("Unsupported or damaged file.");
    expect(rejectMessage("__proto__")).toBe("Unsupported or damaged file.");
  });
  it("parses the server view with omitted zero values", () => {
    const view = videoViewSchema.parse({
      id: "v1",
      purpose: "seller",
      state: "pending",
      missing: [0, 2],
    });
    expect(view.progress).toBe(0);
    expect(view.reject_code).toBe("");
    expect(view.missing).toEqual([0, 2]);
    expect(() =>
      videoViewSchema.parse({ id: "v1", purpose: "seller", state: "queued" }),
    ).toThrow();
  });
  it("accepts only same-origin public video URLs", () => {
    expect(
      publicVideoSchema.parse({
        url: "/api/v1/videos/11111111-1111-4111-8111-111111111111",
      }).duration_ms,
    ).toBe(0);
    expect(() =>
      publicVideoSchema.parse({ url: "https://cdn.example/video.mp4" }),
    ).toThrow();
  });
  it("warns staff only for codecs that do not play everywhere", () => {
    expect(playsEverywhere("avc1")).toBe(true);
    expect(playsEverywhere("avc3")).toBe(true);
    expect(playsEverywhere("hvc1")).toBe(false);
  });
});
