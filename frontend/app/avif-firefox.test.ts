import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Firefox cannot decode tiled ("grid") AVIF, which macOS sips writes for
// larger pictures. (sips also adds an HDR light-level "clli" box; Firefox logs
// it as unsupported but still decodes single-tile files.) Firefox still
// picks an AVIF <source> it cannot decode instead of falling back to the WebP
// or JPEG one, so the picture disappears. Encode AVIF with libavif's avifenc
// (scripts/render-scene-posters.mjs, docs/brand/playora/scenes/MANIFEST.md).
const roots = ["public", "preview-public", "app"] as const;

function avifFiles(directory: string): string[] {
  // Paths come only from the constant roots above and their listings.
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant root path
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return avifFiles(path);
    return entry.name.endsWith(".avif") ? [path] : [];
  });
}

type Box = { type: string; start: number; end: number };

function boxes(data: Buffer, start: number, end: number): Box[] {
  const found: Box[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    let size = data.readUInt32BE(offset);
    let header = 8;
    if (size === 1) {
      size = Number(data.readBigUInt64BE(offset + 8));
      header = 16;
    } else if (size === 0) size = end - offset;
    if (size < header) break;
    found.push({
      type: data.toString("latin1", offset + 4, offset + 8),
      start: offset + header,
      end: Math.min(offset + size, end),
    });
    offset += size;
  }
  return found;
}

/** Item types from the meta box's iinf. */
function avifItemTypes(data: Buffer) {
  const items: string[] = [];
  const meta = boxes(data, 0, data.length).find((box) => box.type === "meta");
  if (!meta) return items;
  // meta is a full box: skip version and flags.
  for (const box of boxes(data, meta.start + 4, meta.end)) {
    if (box.type === "iinf") {
      const count = data.readUInt8(box.start) === 0 ? 2 : 4;
      for (const entry of boxes(data, box.start + 4 + count, box.end)) {
        if (entry.type !== "infe") continue;
        const version = data.readUInt8(entry.start);
        if (version < 2) continue;
        const id = version === 2 ? 2 : 4;
        const at = entry.start + 4 + id + 2;
        items.push(data.toString("latin1", at, at + 4));
      }
    }
  }
  return items;
}

const files = roots.flatMap(avifFiles);

it("finds the repository's AVIF files", () => {
  expect(files.length).toBeGreaterThan(100);
});

it.each(files)(
  "%s decodes in Firefox (single image, no grid tiles)",
  (file) => {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the constant roots
    const items = avifItemTypes(readFileSync(file));
    expect(items).toContain("av01");
    expect(items).not.toContain("grid");
  },
);
