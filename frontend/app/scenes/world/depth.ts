import { NoColorSpace, Texture } from "three";
import { depthHash } from "../assets";
import type { SceneContext } from "../types";

/**
 * D-3D-1: the depth map is used only when its bytes match the bound hash;
 * otherwise the plate stays flat. The verified bytes are decoded directly.
 */
export function loadVerifiedDepth(context: SceneContext, url: string) {
  return context.cache.acquire(
    `depth:${url}`,
    async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) return null;
        const bytes = await response.arrayBuffer();
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const hexDigest = [...new Uint8Array(digest)]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        if (hexDigest !== depthHash) return null;
        const bitmap = await createImageBitmap(new Blob([bytes]), {
          imageOrientation: "flipY",
        });
        const texture = new Texture(bitmap);
        texture.colorSpace = NoColorSpace;
        texture.flipY = false;
        texture.needsUpdate = true;
        return texture;
      } catch {
        return null;
      }
    },
    (promise) => {
      void promise.then((texture) => {
        texture?.dispose();
        const image: unknown = texture?.image;
        if (image instanceof ImageBitmap) image.close();
      });
    },
  );
}
