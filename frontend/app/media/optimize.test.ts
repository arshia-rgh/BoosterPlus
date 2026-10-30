import { expect, it } from "vitest";
import { alreadyLight, moovAfterMdat, optimizedSize } from "./optimize";

it("fits 1280×720 in either orientation with even sides (MEDIA211)", () => {
  expect(optimizedSize(1080, 1920)).toEqual({ width: 720, height: 1280 });
  expect(optimizedSize(1920, 1080)).toEqual({ width: 1280, height: 720 });
  expect(optimizedSize(3840, 2160)).toEqual({ width: 1280, height: 720 });
  // Never upscaled; odd sides become even for the encoder.
  expect(optimizedSize(640, 360)).toEqual({ width: 640, height: 360 });
  expect(optimizedSize(721, 405)).toEqual({ width: 722, height: 406 });
  // A very wide clip is limited by its long side.
  expect(optimizedSize(2560, 720)).toEqual({ width: 1280, height: 360 });
});

it("skips videos that already stream well", () => {
  // The owner's recording: 15 MB over 4.4 s at 1080×1920 is converted.
  expect(alreadyLight(15004206, 4.44, 1080, 1920)).toBe(false);
  expect(alreadyLight(1_300_000, 4.44, 720, 1280)).toBe(true);
  expect(alreadyLight(1_300_000, 4.44, 3840, 2160)).toBe(false);
  expect(alreadyLight(1_300_000, 0, 720, 1280)).toBe(false);
});

function boxes(...items: [string, number, boolean?][]) {
  const parts = items.map(([type, size, large]) => {
    const head = new Uint8Array(large ? 16 : 8);
    const view = new DataView(head.buffer);
    view.setUint32(0, large ? 1 : size);
    head.set(new TextEncoder().encode(type), 4);
    if (large) view.setBigUint64(8, BigInt(size));
    const body = new Uint8Array(size);
    body.set(head);
    return body;
  });
  return new Blob(parts);
}

it("finds the index position from top-level boxes only (M211-E-16)", async () => {
  expect(
    await moovAfterMdat(boxes(["ftyp", 24], ["mdat", 64, true], ["moov", 40])),
  ).toBe(true);
  expect(
    await moovAfterMdat(boxes(["ftyp", 24], ["moov", 40], ["mdat", 64])),
  ).toBe(false);
  expect(
    await moovAfterMdat(boxes(["ftyp", 24], ["free", 32], ["mdat", 64])),
  ).toBe(true);
  expect(await moovAfterMdat(boxes(["ftyp", 8]))).toBe(false);
});
