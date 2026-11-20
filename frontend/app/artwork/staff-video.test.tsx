import { expect, it } from "vitest";
import { bitrateWarning, CODEC_WARNING, videoWarning } from "./staff-video";
import {
  averageBitrate,
  PUBLIC_VIDEO_ADVISED_BPS,
  PUBLIC_VIDEO_MAX_BPS,
} from "../media/video-model";

const info = (size: number, durationMs: number, codec = "avc1") => ({
  id: "v",
  state: "ready",
  durationMs,
  codec,
  size,
});

it("mirrors the server's whole-file average (MEDIA211)", () => {
  expect(averageBitrate(15004206, 4439)).toBe(27040695);
  expect(averageBitrate(0, 1000)).toBe(0);
  expect(averageBitrate(1000, 0)).toBe(0);
});

it("warns strongly above 5 Mbit/s and advises above 2.5 Mbit/s", () => {
  expect(bitrateWarning(info(15004206, 4439))).toBe(
    "At about 27 Mbit/s, this video needs a faster connection than many customers have. Export it at 720p and about 2 Mbit/s, then upload it again.",
  );
  expect(bitrateWarning(info(PUBLIC_VIDEO_MAX_BPS / 8, 1000))).toBe(
    "At about 5 Mbit/s, this video may buffer on slower connections. For more reliable playback, use 720p at about 2 Mbit/s.",
  );
  expect(bitrateWarning(info(PUBLIC_VIDEO_ADVISED_BPS / 8, 1000))).toBe(
    undefined,
  );
  // Length is unknown while checking: no judgement yet.
  expect(bitrateWarning({ ...info(15004206, 0), state: "processing" })).toBe(
    undefined,
  );
  // A checked video without a readable length gets its own note.
  expect(bitrateWarning(info(15004206, 0))).toBe(
    "This video’s length can’t be read, so customers may not be able to play it. Export it as a standard MP4 and upload it again.",
  );
  expect(bitrateWarning(null)).toBe(undefined);
});

it("joins the codec and streaming notes, codec first", () => {
  expect(videoWarning(info(15004206, 4439, "hvc1"))).toBe(
    `${CODEC_WARNING} At about 27 Mbit/s, this video needs a faster connection than many customers have. Export it at 720p and about 2 Mbit/s, then upload it again.`,
  );
  expect(videoWarning(info(1000, 10000))).toBe(undefined);
  expect(videoWarning(undefined)).toBe(undefined);
});
