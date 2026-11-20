/**
 * Boosting URLs (D8, 03 §3.1). One place builds and reads them:
 *
 * - `/games/:slug/boosting` lists the custom boost and the fixed packages.
 * - `/games/:slug/boosting/custom` is the configurator when the game has one
 *   custom service; with several, each lives at `/boosting/:serviceKey`.
 * - `?service=boost` and `/services/:service` answer with a 301 to these.
 */
import { explicitLocale } from "../i18n/locale";

type Keyed = { readonly key: string };

export function boostingPath(slug: string) {
  return `/games/${slug}/boosting`;
}

export function customBoostPath(
  slug: string,
  key: string,
  services: readonly Keyed[],
) {
  const only = services.length === 1 && services[0]?.key === key;
  return `${boostingPath(slug)}/${only ? "custom" : encodeURIComponent(key)}`;
}

/** The catalog service a `/boosting/:service` segment names, if any. */
export function customBoostKey(
  segment: string | undefined,
  services: readonly Keyed[],
): string | null {
  if (!segment) return null;
  if (services.some((service) => service.key === segment)) return segment;
  if (segment === "custom" && services.length === 1)
    return services[0]?.key ?? null;
  return null;
}

/** True on any boosting page: the list, a configurator or a package. */
export function isBoostingPath(pathname: string) {
  return /^\/games\/[^/]+\/(boosting|services|packages)(\/|$)/.test(pathname);
}

/** True on a custom configurator, new or legacy address. */
export function isCustomBoostPath(pathname: string) {
  return /^\/games\/[^/]+\/(boosting\/[^/]+|services\/[^/]+)\/?$/.test(
    pathname,
  );
}

/** Query keys a redirect keeps: the configurator's own state and campaign tags. */
const carried = [
  "step",
  "coupon",
  "request",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
];

export function carriedQuery(search: URLSearchParams, keep = carried) {
  const next = new URLSearchParams();
  for (const key of keep) {
    const value = search.get(key);
    if (value) next.set(key, value);
  }
  const locale = explicitLocale(search);
  if (locale) next.set("lang", locale);
  return next.size ? `?${next.toString()}` : "";
}

/** 404 when a game has boosting switched off (INDEXING236: no soft 404s). */
export function boostingOff(
  capabilities: readonly { service: string; state: string }[],
) {
  return capabilities.find((item) => item.service === "boost")?.state === "off";
}

/** A permanent redirect thrown from a loader, before render (03 §3.2). */
export function movedPermanently(location: string): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router turns a thrown Response into the document status; this is its loader contract.
  throw new Response(null, { status: 301, headers: { Location: location } });
}
