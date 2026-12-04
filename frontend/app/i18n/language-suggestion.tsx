import { useContext, useState } from "react";
import { UNSAFE_DataRouterDataContext, useLocation } from "../portal-router";
import { localeDirection, localePrefix, type Locale } from "./locale";
import { remember } from "./selector";
import { focusHeading } from "../ui/route-focus";
import "./language-suggestion.css";

export interface LanguageSuggestionData {
  locale: Locale;
  label: string;
  message: string;
  accept: string;
  keep: string;
}

/**
 * First visit to an English page whose browser prefers another language: one
 * quiet line in that language. Never a redirect; either answer is remembered.
 */
export function LanguageSuggestion() {
  const root = useContext(UNSAFE_DataRouterDataContext)?.loaderData.root as
    { suggestion?: LanguageSuggestionData | null } | undefined;
  const suggestion = root?.suggestion;
  const [closed, setClosed] = useState(false);
  const location = useLocation();
  if (!suggestion || closed) return null;
  const { locale } = suggestion;
  const path = `${location.pathname === "/" ? "" : location.pathname}${location.search}${location.hash}`;
  return (
    <aside
      className="language-suggestion"
      lang={locale}
      dir={localeDirection(locale)}
      aria-label={suggestion.label}
    >
      <div className="wrap">
        <span>{suggestion.message}</span>
        <a
          href={`${localePrefix(locale)}${path}`}
          onClick={() => {
            remember(locale);
          }}
        >
          {suggestion.accept}
        </a>
        {/* `/en` saves English on the server, so this also works without JS. */}
        <a
          className="language-suggestion-keep"
          href={`/en${path}`}
          onClick={(event) => {
            event.preventDefault();
            remember("en");
            setClosed(true);
            // The line leaves; keyboard users continue from the page heading.
            focusHeading();
          }}
        >
          {suggestion.keep}
        </a>
      </div>
    </aside>
  );
}
