import {
  availableNamespaces,
  createTranslator,
  loadResources,
} from "./runtime";
import {
  browserLocale,
  DEFAULT_LOCALE,
  localePrefix,
  pathLocale,
  resolveLocale,
  savedLocale,
  usesPathLocale,
} from "./locale";
import type { Portal } from "../identity/portal";
import { routeNamespaces } from "./route-namespaces";

// The browser adds catalogs with the same map (root-data.ts).
export { routeNamespaces };

/** Kept for callers that inspect an entire portal, not used for page hydration. */
export function portalNamespaces(
  portal: Portal,
  available = availableNamespaces(),
) {
  const excluded =
    portal === "customer"
      ? ["admin", "operations", "reports", "suppliers", "catalogAdmin"]
      : portal === "booster"
        ? [
            "admin",
            "home",
            "operations",
            "reports",
            "suppliers",
            "catalogAdmin",
          ]
        : [];
  return available.filter((namespace) => !excluded.includes(namespace));
}

export async function loadRequestI18n(
  request: Request,
  portal: Portal = "customer",
) {
  const pathname = new URL(request.url).pathname;
  const pathMode = usesPathLocale(pathname, portal);
  const locale = resolveLocale(request, pathMode);
  const namespaces = routeNamespaces(
    pathMode ? pathname.slice(localePrefix(locale).length) || "/" : pathname,
    portal,
  );
  return {
    locale,
    pathMode,
    resources: await loadResources(locale, namespaces),
    suggestion: pathMode ? await languageSuggestion(request, pathname) : null,
  };
}

/** A first visit to an English page whose browser prefers another language gets one quiet offer, in that language. */
async function languageSuggestion(request: Request, pathname: string) {
  if (pathLocale(pathname) || savedLocale(request)) return null;
  const locale = browserLocale(request);
  if (locale === DEFAULT_LOCALE) return null;
  const t = createTranslator(
    locale,
    await loadResources(locale, ["common"]),
    "common",
  );
  const label = t("language"),
    message = t("languageSuggest"),
    accept = t("languageSwitch"),
    keep = t("languageKeep");
  return label && message && accept && keep
    ? { locale, label, message, accept, keep }
    : null;
}
