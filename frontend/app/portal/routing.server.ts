import type { PortalRouting } from "./routing";
import { savedLocale } from "../i18n/locale";

export function routingContext(request: Request): PortalRouting | null {
  const admin = process.env.ADMIN_PUBLIC_ORIGIN;
  const booster = process.env.BOOSTER_PUBLIC_ORIGIN;
  if (!admin && !booster) return null;
  const customer = process.env.PUBLIC_ORIGIN;
  const portal = request.headers.get("X-Playora-Frontend-Portal");
  if (
    !customer ||
    !admin ||
    !booster ||
    !["customer", "admin", "booster"].includes(portal ?? "")
  )
    throw new Error("Portal routing context is unavailable");
  // The Node entrypoint validates the three configured origins and overwrites
  // this header after exact host routing. None of these values are credentials.
  const locale = savedLocale(request);
  return {
    portal: portal as PortalRouting["portal"],
    origins: { customer, admin, booster },
    ...(locale ? { savedLocale: locale } : {}),
  };
}

/** Anonymous SSR reads use the configured storefront authority, without user
 * cookies. The API counts its limits per visitor address (card #317): pass the
 * page's own request, whose address header the Node entrypoint overwrites. */
export function publicAPIHeaders(
  request: Request | undefined,
): Record<string, string> {
  if (!process.env.ADMIN_PUBLIC_ORIGIN && !process.env.BOOSTER_PUBLIC_ORIGIN)
    return {};
  const origin = process.env.PUBLIC_ORIGIN;
  const key = process.env.PROXY_SHARED_KEY;
  if (!origin || !key || key.length < 32)
    throw new Error("Public API authority is unavailable");
  const address = request?.headers.get("X-Playora-Frontend-Client-Ip");
  return {
    "X-Booster-Proxy-Key": key,
    "X-Playora-Request-Origin": origin,
    ...(address ? { "X-Booster-Client-Ip": address } : {}),
  };
}
