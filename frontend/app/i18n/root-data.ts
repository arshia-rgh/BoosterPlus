import { useEffect } from "react";
import type { Resource } from "i18next";
import type { Portal } from "../identity/portal";
import {
  DEFAULT_LOCALE,
  localePrefix,
  pathLocale,
  type Locale,
} from "./locale";
import { routeNamespaces } from "./route-namespaces";
import { loadResources } from "./runtime";

type RootData = {
  locale: Locale;
  pathMode: boolean;
  resources: Resource;
  routing?: { portal?: Portal } | null;
};
// What the root last rendered, and the `lang` query of the page it was for.
let held: { data: RootData; lang: string | null } | undefined;

/** Call from the root layout with its loader data. */
export function useHeldRootData(data: RootData | undefined) {
  useEffect(() => {
    if (data)
      held = {
        data,
        lang: new URLSearchParams(window.location.search).get("lang"),
      };
  }, [data]);
}

/**
 * A path change keeps the root data the browser already has and adds only the
 * catalogs the new route family needs, from the hashed static files. The
 * server is asked again only when the language may have changed or nothing is
 * held yet.
 */
export function rootClientLoader<T extends RootData>(fixedPortal?: Portal) {
  return async ({
    request,
    serverLoader,
  }: {
    request: Request;
    serverLoader: () => Promise<T>;
  }): Promise<T> => {
    const url = new URL(request.url);
    const current = held;
    if (!current) return serverLoader();
    const { locale, pathMode, resources } = current.data;
    const sameLanguage = pathMode
      ? (pathLocale(url.pathname) ?? DEFAULT_LOCALE) === locale
      : url.searchParams.get("lang") === current.lang;
    if (!sameLanguage) return serverLoader();
    // English is loaded with every catalog, including those a language lacks.
    const have = resources.en;
    const missing = routeNamespaces(
      pathMode
        ? url.pathname.slice(localePrefix(locale).length) || "/"
        : url.pathname,
      // The storefront root serves the portal its request named.
      fixedPortal ?? current.data.routing?.portal ?? "customer",
    ).filter((namespace) => !Object.hasOwn(have ?? {}, namespace));
    if (!missing.length) return current.data as T;
    let added: Resource;
    try {
      added = await loadResources(locale, missing);
    } catch {
      // A catalog file that did not load (offline, a new release): the
      // server still has it.
      return serverLoader();
    }
    const before = new Map(Object.entries(resources));
    return {
      ...current.data,
      resources: {
        ...resources,
        ...Object.fromEntries(
          Object.entries(added).map(([language, catalogs]) => [
            language,
            { ...before.get(language), ...catalogs },
          ]),
        ),
      },
    } as T;
  };
}
