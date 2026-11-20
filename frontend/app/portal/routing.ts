import type { To } from "../portal-router";
import { portalFromPath, type Portal } from "../identity/portal";
import { localizeDestination, type Locale } from "../i18n/locale";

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
export function portalDestination(to: To, routing: PortalRouting | null): To {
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
  return origin + localizeDestination(relative, routing.savedLocale ?? null);
}

export function externalDestination(to: To): to is string {
  return (
    typeof to === "string" &&
    (to.startsWith("https://") ||
      to.startsWith("http://") ||
      to.startsWith("//"))
  );
}
