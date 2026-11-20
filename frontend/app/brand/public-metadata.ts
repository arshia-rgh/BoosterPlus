import type { MetaArgs } from "../portal-router";
import { publicOrigin } from "./share";
import {
  normalizeLocale,
  SUPPORTED_LOCALES,
  type Locale,
} from "../i18n/locale";
import { createTranslator, type Resource } from "../i18n/runtime";

export type PublicMetaArgs = Partial<MetaArgs>;

/** Keep distinct pages and agreement versions, dropping navigation/tracking state. */
export function canonicalPath(pathname: string, search = "") {
  let path = pathname.replace(/\/+$/, "") || "/";
  const input = new URLSearchParams(search);
  const query = new URLSearchParams();
  if (/^\/games\/[^/]+$/.test(path)) {
    const service = input.get("service");
    if (service === "accounts" || service === "shop" || service === "news")
      path += "/" + service;
    // D8: the old query form redirects to the boosting path (301).
    else if (
      service === "boost" ||
      ["custom", "packages"].includes(input.get("path") ?? "")
    )
      path += "/boosting";
  }
  // A later page has different entries. Its cursor and filter context must not
  // canonicalize to the first page or a different filtered result set.
  let keys: string[] = [];
  if (path === "/games") keys = ["after"];
  else if (path === "/accounts" || /^\/games\/[^/]+\/accounts$/.test(path))
    keys = [
      "search",
      "region",
      "rank",
      "currency",
      "max_minor",
      "sort",
      "after",
    ];
  else if (/^\/games\/[^/]+\/shop$/.test(path))
    keys = ["q", "region", "category", "method", "sort", "after"];
  else if (/^\/games\/[^/]+\/news$/.test(path)) keys = ["q", "kind", "after"];
  else if (/^\/games\/[^/]+\/reviews$/.test(path))
    keys = ["service", "package", "after"];
  if (path === "/accounts") keys.push("slug");
  for (const key of keys) {
    const value = input.get(key);
    if (value) query.set(key, value);
  }
  if (path === "/terms" || path.startsWith("/policies/")) {
    const version = input.get("version");
    if (version) query.set("version", version);
  }
  const locale = normalizeLocale(input.get("lang") ?? "");
  if (locale && locale !== "en") query.set("lang", locale);
  return path + (query.size ? "?" + query.toString() : "");
}

/** The existing URL is the English canonical; other languages retain its filters. */
export function localePath(path: string, locale: Locale) {
  const url = new URL(path, "https://playora.invalid");
  if (locale === "en") url.searchParams.delete("lang");
  else url.searchParams.set("lang", locale);
  return url.pathname + url.search;
}

export function languageAlternates(origin: string, path: string) {
  return [
    ...SUPPORTED_LOCALES.map((locale) => ({
      tagName: "link" as const,
      rel: "alternate",
      hrefLang: locale,
      href: origin + localePath(path, locale),
    })),
    {
      tagName: "link" as const,
      rel: "alternate",
      hrefLang: "x-default",
      href: origin + localePath(path, "en"),
    },
  ];
}

export function metadataTranslator(
  args: PublicMetaArgs = {},
  namespace = "metadata",
) {
  const data = args.matches?.find((match) => match.id === "root")?.loaderData;
  const root =
    data && typeof data === "object"
      ? (data as { locale?: unknown; resources?: Resource })
      : {};
  const locale =
    typeof root.locale === "string"
      ? (normalizeLocale(root.locale) ?? "en")
      : "en";
  return createTranslator(locale, root.resources, namespace);
}

export function publicPageMetadata(
  args: PublicMetaArgs = {},
  page?: { origin: string | null; path: string },
) {
  if (args.error) return [{ name: "robots", content: "noindex,follow" }];
  const root = args.matches?.find((match) => match.id === "root")?.loaderData;
  const configured =
    root &&
    typeof root === "object" &&
    "publicOrigin" in root &&
    typeof root.publicOrigin === "string"
      ? root.publicOrigin
      : undefined;
  const origin = publicOrigin(page ? (page.origin ?? undefined) : configured);
  const path = page?.path ?? args.location?.pathname;
  if (!origin || !path || !path.startsWith("/") || path.startsWith("//"))
    return [];
  const locale =
    root &&
    typeof root === "object" &&
    "locale" in root &&
    typeof root.locale === "string"
      ? normalizeLocale(root.locale)
      : null;
  const canonical = canonicalPath(path, args.location?.search);
  const localized = locale ? localePath(canonical, locale) : canonical;
  return [
    {
      tagName: "link",
      rel: "canonical",
      href: origin + localized,
    },
    ...languageAlternates(origin, canonical),
  ];
}
