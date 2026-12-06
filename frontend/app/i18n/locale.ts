import type { To } from "../portal-router";

export const SUPPORTED_LOCALES = [
  "en",
  "ar",
  "fr",
  "id",
  "ja",
  "zh-Hans",
  "ru",
] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "playora_locale";
export const LOCALE_NAMES: Readonly<Record<Locale, string>> = {
  en: "English",
  ar: "العربية",
  fr: "Français",
  id: "Bahasa Indonesia",
  ja: "日本語",
  "zh-Hans": "简体中文",
  ru: "Русский",
};

/** Unsupported scripts do not silently become another written language. */
export function normalizeLocale(
  value: string | null | undefined,
): Locale | null {
  if (!value || value.length > 100) return null;
  let tag: Intl.Locale;
  try {
    tag = new Intl.Locale(value);
  } catch {
    return null;
  }
  if (tag.language === "zh") {
    if (
      (tag.script && tag.script !== "Hans") ||
      ["TW", "HK", "MO"].includes(tag.region ?? "")
    )
      return null;
    return "zh-Hans";
  }
  return SUPPORTED_LOCALES.find((locale) => locale === tag.language) ?? null;
}

export function localeDirection(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** An unsupported explicit choice selects English on the current and subsequent pages. */
export function explicitLocale(search: URLSearchParams): Locale | null {
  const tag = search.get("lang");
  return tag ? (normalizeLocale(tag) ?? DEFAULT_LOCALE) : null;
}

export function savedLocale(request: Request): Locale | null {
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .find((part) => part.trim().startsWith(`${LOCALE_COOKIE}=`));
  if (cookie) {
    let value = cookie.trim().slice(LOCALE_COOKIE.length + 1);
    if (value.startsWith('"') && value.endsWith('"'))
      value = value.slice(1, -1);
    if (!value) return null;
    try {
      const selected = normalizeLocale(decodeURIComponent(value));
      return selected ?? DEFAULT_LOCALE;
    } catch {
      /* A malformed preference must not break the document request. */
      return DEFAULT_LOCALE;
    }
  }
  return null;
}

// Match one range so an unrecognized tag or invalid quality cannot discard its neighbors.
const languageWeight = /^q=(0|1|0\.[0-9]{0,3}|1\.0{0,3})$/i;

/** Storefront URL prefix: lowercase, never for English (`/ru/games`, `/zh-hans/games`). */
export function localePrefix(locale: Locale): string {
  return locale === DEFAULT_LOCALE ? "" : `/${locale.toLowerCase()}`;
}

/** The language a storefront path names, or null for an unprefixed (English) path. */
export function pathLocale(pathname: string): Locale | null {
  // `/ru.data` is the `/ru` home page's route data.
  const first = /^\/([^/]+?)(?=\/|\.data$|$)/.exec(pathname)?.[1] ?? "";
  return (
    SUPPORTED_LOCALES.find(
      (locale) =>
        locale !== DEFAULT_LOCALE && localePrefix(locale) === `/${first}`,
    ) ?? null
  );
}

/**
 * A loader request's path as its routes see it: no `.data` suffix and no
 * language prefix. Under a `/ru` basename `request.url` keeps the prefix,
 * while React Router adds it again to every redirect a loader throws.
 */
export function routePath(url: URL): string {
  // A trailing-slash page's data is `/games/x/_.data` (React Router's getNormalizedPath).
  const path = url.pathname.replace(/\/_\.data$/, "/").replace(/\.data$/, "");
  const locale = pathLocale(path);
  return (locale ? path.slice(localePrefix(locale).length) : path) || "/";
}

/** Storefront paths carry the language; mirrored staff paths in development keep the query. */
export function usesPathLocale(pathname: string, portal: string): boolean {
  return (
    portal === "customer" && !/^\/(?:admin|booster)(?:[/.]|$)/i.test(pathname)
  );
}

/** Storefront: the path alone decides (unprefixed is English). Staff hosts: query, then saved choice, then browser. */
export function resolveLocale(request: Request, pathMode = false): Locale {
  if (pathMode)
    return pathLocale(new URL(request.url).pathname) ?? DEFAULT_LOCALE;
  const selected =
    explicitLocale(new URL(request.url).searchParams) ?? savedLocale(request);
  if (selected) return selected;
  return browserLocale(request);
}

/** Weighted Accept-Language choice among supported languages, else English. */
export function browserLocale(request: Request): Locale {
  const header = request.headers.get("accept-language") ?? "";
  if (header.length > 4096) return DEFAULT_LOCALE;
  let best: Locale = DEFAULT_LOCALE;
  let highest = 0;
  for (const entry of header.split(",")) {
    const [tag, quality, extra] = entry.split(";");
    if (extra !== undefined) continue;
    let weight = 1;
    if (quality !== undefined) {
      const match = languageWeight.exec(quality.trim());
      if (!match) continue;
      weight = Number(match[1]);
    }
    if (weight > highest) {
      const locale = normalizeLocale(tag?.trim());
      if (locale) {
        best = locale;
        highest = weight;
      }
    }
  }
  return best;
}

/** Keep opaque query bytes (including order request keys) untouched when adding a locale. */
export function localizeDestination(to: string, locale: Locale | null): string;
export function localizeDestination(to: To, locale: Locale | null): To;
export function localizeDestination(to: To, locale: Locale | null): To {
  if (!locale) return to;
  const path = typeof to === "string" ? to : (to.pathname ?? "");
  if (
    /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(path) ||
    /^\/api(?:\/|$|[?#])/.test(path)
  )
    return to;
  if (typeof to === "string") {
    if (!to) return to;
    const hashAt = to.indexOf("#");
    const body = hashAt < 0 ? to : to.slice(0, hashAt);
    const hash = hashAt < 0 ? "" : to.slice(hashAt);
    const queryAt = body.indexOf("?");
    if (
      new URLSearchParams(queryAt < 0 ? "" : body.slice(queryAt + 1)).has(
        "lang",
      )
    )
      return to;
    return `${body}${queryAt < 0 ? "?" : body.endsWith("?") || body.endsWith("&") ? "" : "&"}lang=${locale}${hash}`;
  }
  if (!to.pathname && !to.search) return to;
  const search = to.search ?? "";
  if (new URLSearchParams(search).has("lang")) return to;
  return {
    ...to,
    search: `${search || "?"}${search && !search.endsWith("?") && !search.endsWith("&") ? "&" : ""}lang=${locale}`,
  };
}

/** Route changes load their catalogs; ordinary record queries keep root data stable. */
export function shouldRevalidateLocale({
  currentUrl,
  nextUrl,
}: {
  currentUrl: URL;
  nextUrl: URL;
}): boolean {
  return (
    currentUrl.pathname !== nextUrl.pathname ||
    currentUrl.searchParams.get("lang") !== nextUrl.searchParams.get("lang")
  );
}

/** Native names in SUPPORTED_LOCALES order (never translated). */
export const LOCALE_ENTRIES = Object.entries(LOCALE_NAMES) as [
  Locale,
  string,
][];
