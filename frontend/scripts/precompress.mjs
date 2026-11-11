import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";

const root = process.argv[2];
const brotli = promisify(brotliCompress);
const gzipFile = promisify(gzip);
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:js|css)$/.test(entry.name)) continue;
  const path = join(root, entry.name);
  const raw = await readFile(path);
  for (const [extension, encoded] of [
    [
      "br",
      await brotli(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
    ],
    ["gz", await gzipFile(raw, { level: 9 })],
  ]) {
    if (encoded.length < raw.length)
      await writeFile(path + "." + extension, encoded);
  }
}
