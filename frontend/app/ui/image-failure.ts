import { useCallback } from "react";

/**
 * R-030's failure path for pictures (assets 2, 3 and 7; the rank emblem and
 * `LoadingImage` do the same): a server-rendered image can fail before
 * hydration attaches `onError`, so the mount also checks it. A finished image
 * with a source and no pixels has failed. Pass the returned ref to the <img>
 * and the same `fail` as its `onError`; checking again is harmless.
 */
export function useImageFailureRef(fail: () => void) {
  return useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.currentSrc && !image.naturalWidth) fail();
    },
    [fail],
  );
}
