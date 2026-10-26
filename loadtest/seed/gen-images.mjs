import { privateDirectory, writePrivateText } from "./private-files.mjs";
import fs from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { crc32 } from "../k6/lib/core/png.js";

function chunk(type, data) {
  const t = Buffer.from(type);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length);
  t.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([t, data])), 8 + data.length);
  return out;
}
export function makePNG(width, height) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const raw = Buffer.alloc(height * (width * 3 + 1));
  let seed = 0x12345678;
  for (let y = 0; y < height; y++)
    for (let x = 1; x <= width * 3; x++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      raw[y * (width * 3 + 1) + x] = seed & 255;
    }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
export function generateImages(directory) {
  const images = path.join(directory, "images");
  fs.mkdirSync(images, { recursive: true, mode: 0o700 });
  privateDirectory(images);
  for (const [name, side] of [
    ["small", 128],
    ["medium", 512],
    ["max", 1170],
  ])
    writePrivateText(path.join(images, `${name}.png`), makePNG(side, side));
}
