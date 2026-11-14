// Copies the 3D experience's scene pictures, layers and posters
// (preview-public/) into a storefront build, only when it is a
// VITE_3D_PREVIEW=1 build. The pictures are approved for publication
// (docs/brand/playora/scenes/MANIFEST.md), but they ship with the 3D
// experience, whose release is a separate owner decision: normal builds stay
// on the Static tier and carry none of them.
import { cp } from "node:fs/promises";

if (process.env.VITE_3D_PREVIEW === "1") {
  await cp(
    new URL("../preview-public/", import.meta.url),
    new URL("../build/storefront/client/", import.meta.url),
    { recursive: true },
  );
  console.log("Preview build: copied preview-public/ into the storefront.");
}
