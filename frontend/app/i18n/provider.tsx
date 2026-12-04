import { createContext, useContext, useMemo, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import type { Resource, i18n } from "i18next";
import { createI18n } from "./runtime";
import { createFormatters } from "./format";
import { DEFAULT_LOCALE, localeDirection, type Locale } from "./locale";

const LocaleContext = createContext<{
  locale: Locale;
  instance: i18n;
  pathMode: boolean;
} | null>(null);

/** Uses the very same preloaded data for SSR and hydration; never detects language during render. */
export function I18nProvider({
  locale,
  resources,
  pathMode = false,
  children,
}: {
  locale: Locale;
  resources: Resource;
  /** Storefront: the language is the URL's first path segment. */
  pathMode?: boolean;
  children: ReactNode;
}) {
  const instance = useMemo(
    () => createI18n(locale, resources),
    [locale, resources],
  );
  const value = useMemo(
    () => ({ locale, instance, pathMode }),
    [locale, instance, pathMode],
  );
  return (
    <LocaleContext value={value}>
      <I18nextProvider i18n={instance}>{children}</I18nextProvider>
    </LocaleContext>
  );
}

/** Namespace defaults to common. Supply defaultValue when rendering outside an app root. */
export function useI18n(namespace = "common") {
  const context = useContext(LocaleContext);
  const instance = useMemo(() => context?.instance ?? createI18n(), [context]);
  const locale = context?.locale ?? DEFAULT_LOCALE;
  const { t } = useTranslation(namespace, {
    i18n: instance,
    useSuspense: false,
  });
  const formatters = useMemo(() => createFormatters(locale), [locale]);
  return {
    t,
    i18n: instance,
    locale,
    pathMode: context?.pathMode ?? false,
    dir: localeDirection(locale),
    ...formatters,
  };
}
