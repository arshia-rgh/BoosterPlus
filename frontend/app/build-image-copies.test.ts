import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Build copies are imported (content-hashed, immutable caching) while the
// public originals keep their URLs for catalog data and existing links. A
// changed image must change both, or the cached copy and the public URL would
// disagree.
const copies = [
  ["app/home/scenes", "public/artwork/service-scenes", 15],
  ["app/catalog/scenes", "public/artwork/mlbb-services", 8],
  ["app/ui/artwork", "public/artwork", 2],
  ["app/brand/logo", "public/brand", 1],
] as const;

it.each(copies)("%s matches %s byte for byte", (copy, original, count) => {
  // Paths come only from the constant table above and its directory listing.
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant table path
  const names = readdirSync(copy).filter((name) =>
    /\.(?:webp|jpg|svg)$/.test(name),
  );
  expect(names).toHaveLength(count);
  for (const name of names) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant table path
    const built = readFileSync(`${copy}/${name}`);
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant table path
    const published = readFileSync(`${original}/${name}`);
    expect(built.equals(published), name).toBe(true);
  }
});
