import { createContext, useContext } from "react";
import { publicVideoURL } from "./video-model";

/**
 * MEDIA211: the separate DNS-only media host carries video bytes outside the
 * website CDN. Only these two narrow paths move there; every other request,
 * and every staff grant, stays on its portal host.
 */
const streamPath = /^\/api\/v1\/media\/videos\/[0-9a-f-]{36}\/stream\?/;

/** Exact HTTPS origin, or null for anything else. */
export function validMediaOrigin(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    // Loopback HTTP matches the development server's rule (M211-E-19).
    const loopback =
      url.hostname === "localhost" || url.hostname.endsWith(".localhost");
    return (url.protocol === "https:" ||
      (url.protocol === "http:" && loopback)) &&
      url.origin === value &&
      !url.username &&
      !url.password
      ? value
      : null;
  } catch {
    return null;
  }
}

/** Absolute media-host address for a public video or customer stream path. */
export function mediaURL(path: string, origin: string | null): string {
  return origin && (publicVideoURL.test(path) || streamPath.test(path))
    ? origin + path
    : path;
}

/** Server-configured media origin, provided by the root layout. */
export const MediaOriginContext = createContext<string | null>(null);

/** Media origin for rendering (SSR and client); null outside the app shell. */
export function useMediaOrigin(): string | null {
  return validMediaOrigin(useContext(MediaOriginContext));
}

/** Client-only read for plain functions; the root layout renders the tag. */
export function documentMediaOrigin(): string | null {
  if (typeof document === "undefined") return null;
  return validMediaOrigin(
    document
      .querySelector('meta[name="playora-media-origin"]')
      ?.getAttribute("content"),
  );
}
