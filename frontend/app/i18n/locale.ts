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
    try {
      const selected = normalizeLocale(
        decodeURIComponent(cookie.trim().slice(LOCALE_COOKIE.length + 1)),
      );
      return selected ?? DEFAULT_LOCALE;
    } catch {
      /* A malformed preference must not break the document request. */
      return DEFAULT_LOCALE;
    }
  }
  return null;
}

/** Explicit route selection, then host-only preference, then browser negotiation. */
export function resolveLocale(request: Request): Locale {
  const selected =
    explicitLocale(new URL(request.url).searchParams) ?? savedLocale(request);
  if (selected) return selected;
  const preferred = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((entry, index) => {
      const [tag, ...parameters] = entry.trim().split(";");
      const quality = parameters
        .find((parameter) => parameter.trim().startsWith("q="))
        ?.trim()
        .slice(2);
      const weight = quality === undefined ? 1 : Number(quality);
      return { locale: normalizeLocale(tag), weight, index };
    })
    .filter(
      ({ locale, weight }) =>
        locale && Number.isFinite(weight) && weight > 0 && weight <= 1,
    )
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return preferred[0]?.locale ?? DEFAULT_LOCALE;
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
