import {
  createInstance,
  type Resource,
  type ResourceLanguage,
  type TFunction,
} from "i18next";
import englishCommon from "./locales/en/common.json" with { type: "json" };
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, type Locale } from "./locale";

export type Translator = TFunction;
export type { Resource } from "i18next";
// Vite expands this at build time. Plain Node (Playwright specs) may import this
// module, but calling this, createI18n or createTranslator there throws.
const catalogs = () =>
  import.meta.glob<{ default: ResourceLanguage }>("./locales/*/*.json");
const englishResources: Resource = { en: { common: englishCommon } };

/** Each caller owns its instance. Never mutate a module-level server language. */
export function createI18n(
  locale: Locale = DEFAULT_LOCALE,
  resources: Resource = englishResources,
  namespace = "common",
) {
  return buildI18n(locale, resources, namespace, (own) => structuredClone(own));
}

function buildI18n(
  locale: Locale,
  resources: Resource,
  namespace: string,
  // The copy keeps i18next off the shared catalog modules.
  copy: (ownResources: Resource) => Resource,
) {
  const instance = createInstance();
  const ownResources: Resource = {
    ...resources,
    en: { common: englishCommon, ...resources.en },
  };
  const warned = new Set<string>();
  const warnMissing = (key: string, ns = namespace) => {
    const label = `${locale}:${ns}:${key}`;
    if (
      import.meta.env.DEV &&
      import.meta.env.MODE !== "test" &&
      !warned.has(label)
    ) {
      warned.add(label);
      console.warn(`[i18n] Missing translation: ${label}`);
    }
  };
  void instance.init({
    lng: locale,
    fallbackLng: "en",
    supportedLngs: [...SUPPORTED_LOCALES],
    load: "currentOnly",
    resources: copy(ownResources),
    ns: [
      ...new Set(
        Object.values(ownResources).flatMap((language) =>
          Object.keys(language),
        ),
      ),
    ],
    defaultNS: namespace,
    fallbackNS: "common",
    initAsync: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    returnEmptyString: false,
    // Missing copy must never expose an implementation key to a visitor.
    parseMissingKeyHandler: (key, defaultValue) => {
      warnMissing(key);
      return defaultValue ?? englishCommon.unavailable;
    },
  });
  if (
    import.meta.env.DEV &&
    import.meta.env.MODE !== "test" &&
    locale !== "en"
  ) {
    const visit = (value: unknown, ns: string, prefix = "") => {
      if (typeof value === "string") {
        // Locale-specific plural forms are validated by the catalog check.
        if (
          !/_(?:zero|one|two|few|many|other)$/.test(prefix) &&
          !instance.exists(prefix, {
            lng: locale,
            ns,
            fallbackLng: false,
            fallbackNS: false,
          })
        )
          warnMissing(prefix, ns);
      } else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value))
          visit(child, ns, prefix ? `${prefix}.${key}` : key);
      }
    };
    for (const [ns, messages] of Object.entries(ownResources.en ?? {}))
      visit(messages, ns);
  }
  return instance;
}

// Card #1061: the root layouts render on every router state change and each
// meta() asks again, so translators are kept per resources object, language
// and namespace, and share one copy of that object. Each request loads its own
// object (loadResources), so nothing kept crosses requests. Only fixed
// translators leave this module, never their instances; a kept translator is
// shared, so never assign its lng, ns or keyPrefix. Without resources nothing
// is kept.
const kept = new WeakMap<
  Resource,
  { copy?: Resource; translators: Map<string, Translator> }
>();

/** Pure-function and metadata callers pass the request's locale and resources explicitly. */
export function createTranslator(
  locale: Locale = DEFAULT_LOCALE,
  resources?: Resource,
  namespace = "common",
): Translator {
  if (!resources)
    return createI18n(locale, resources, namespace).getFixedT(
      locale,
      namespace,
    );
  let entry = kept.get(resources);
  if (!entry) {
    entry = { translators: new Map() };
    kept.set(resources, entry);
  }
  const key = `${locale} ${namespace}`;
  let translator = entry.translators.get(key);
  if (!translator) {
    const shared = entry;
    translator = buildI18n(locale, resources, namespace, (own) => {
      shared.copy ??= structuredClone(own);
      return shared.copy;
    }).getFixedT(locale, namespace);
    entry.translators.set(key, translator);
  }
  return translator;
}

export function availableNamespaces(): string[] {
  return [
    ...new Set(
      Object.keys(catalogs())
        .map((path) =>
          path
            .split("/")
            .at(-1)
            ?.replace(/\.json$/, ""),
        )
        .filter((value): value is string => !!value),
    ),
  ];
}

/** Only the selected language and English fallback are serialized for hydration. */
export async function loadResources(
  locale: Locale,
  namespaces: readonly string[],
): Promise<Resource> {
  const languages = await Promise.all(
    [...new Set([DEFAULT_LOCALE, locale])].map(async (language) => {
      const entries = await Promise.all(
        [...new Set(["common", ...namespaces])].map(async (namespace) => {
          const load = catalogs()[`./locales/${language}/${namespace}.json`];
          return load ? ([namespace, (await load()).default] as const) : null;
        }),
      );
      return [
        language,
        Object.fromEntries(entries.filter((entry) => entry !== null)),
      ] as const;
    }),
  );
  return Object.fromEntries(languages);
}
