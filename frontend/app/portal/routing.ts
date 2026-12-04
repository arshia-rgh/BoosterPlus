import type { To } from "../portal-router";
import { portalFromPath, type Portal } from "../identity/portal";
import {
  localePrefix,
  localizeDestination,
  normalizeLocale,
  type Locale,
} from "../i18n/locale";

/** Public routing context supplied by the validated frontend host, never a role grant. */
export interface PortalRouting {
  portal: Portal;
  origins: Record<Portal, string>;
  savedLocale?: Locale;
}

export function canonicalPath(
  path: string,
  routing: PortalRouting | null,
): string {
  if (!routing || routing.portal === "customer") return path;
  const prefix = `/${routing.portal}`;
  if (path === prefix || path.startsWith(`${prefix}/`)) return path;
  return prefix + (path === "/" ? "" : path);
}

/** Components retain canonical paths; only the navigation boundary emits public URLs. */
export function portalDestination(
  to: To,
  routing: PortalRouting | null,
  pageLocale: Locale | null = null,
): To {
  if (!routing) return to;
  const path = typeof to === "string" ? to : (to.pathname ?? "");
  if (!path.startsWith("/") || path.startsWith("//")) return to;
  const pathOnly = path.split(/[?#]/, 1)[0] ?? "";
  // Download/reveal endpoints retain this host's session and trusted proxy.
  // API namespaces describe authority, not browser workspace route prefixes.
  if (pathOnly === "/api" || pathOnly.startsWith("/api/")) return to;
  const portal = portalFromPath(pathOnly);
  const prefix = portal === "customer" ? "" : `/${portal}`;
  const pathname = path.slice(prefix.length) || "/";
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const origin =
    portal === "customer"
      ? routing.origins.customer
      : portal === "admin"
        ? routing.origins.admin
        : routing.origins.booster;
  if (portal === routing.portal)
    return typeof to === "string"
      ? normalized
      : { ...to, pathname: normalized };
  const relative =
    typeof to === "string"
      ? normalized
      : normalized +
        (to.search ? `?${to.search.replace(/^\?/, "")}` : "") +
        (to.hash ? `#${to.hash.replace(/^#/, "")}` : "");
  // A saved preference is host-only. An explicit destination or source query already wins.
  const locale = pageLocale ?? routing.savedLocale ?? null;
  if (portal === "customer") return origin + storefrontPath(relative, locale);
  return origin + localizeDestination(relative, locale);
}

/** The storefront names its language in the path; other query bytes stay as they are. */
function storefrontPath(relative: string, locale: Locale | null) {
  const hashAt = relative.indexOf("#");
  const body = hashAt < 0 ? relative : relative.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : relative.slice(hashAt);
  const queryAt = body.indexOf("?");
  const path = queryAt < 0 ? body : body.slice(0, queryAt);
  let chosen = locale;
  const fields = (queryAt < 0 ? "" : body.slice(queryAt + 1))
    .split("&")
    .filter((field) => {
      const params = new URLSearchParams(field);
      if (!params.has("lang")) return field !== "";
      chosen = normalizeLocale(params.get("lang")) ?? chosen;
      return false;
    });
  const prefix = chosen ? localePrefix(chosen) : "";
  return (
    prefix +
    (prefix && path === "/" ? "" : path) +
    (fields.length ? `?${fields.join("&")}` : "") +
    hash
  );
}

export function externalDestination(to: To): to is string {
  return (
    typeof to === "string" &&
    (to.startsWith("https://") ||
      to.startsWith("http://") ||
      to.startsWith("//"))
  );
}
