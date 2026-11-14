// Copies the 3D experience's scene pictures, layers and posters
// (preview-public/) into the storefront build. The pictures are approved for
// publication (docs/brand/playora/scenes/MANIFEST.md) and the 3D experience
// is released in every build (owner decision, 14 November 2026).
import { cp } from "node:fs/promises";

await cp(
  new URL("../preview-public/", import.meta.url),
  new URL("../build/storefront/client/", import.meta.url),
  { recursive: true },
);
console.log("Copied the scene pictures (preview-public/) into the storefront.");
