import { useId } from "react";
import { useLocation, useNavigate } from "../portal-router";
import {
  LOCALE_COOKIE,
  LOCALE_NAMES,
  normalizeLocale,
  type Locale,
} from "./locale";
import { useI18n } from "./provider";

/** Replace only the language field, keeping opaque order keys and other query bytes intact. */
function selectedSearch(search: string, locale: Locale) {
  const selection = `lang=${locale}`;
  if (search.length <= 1) return "?" + selection;
  const fields: string[] = [];
  let replaced = false;
  for (const field of search.slice(1).split("&")) {
    if (new URLSearchParams("?" + field).has("lang")) {
      if (!replaced) fields.push(selection);
      replaced = true;
    } else {
      fields.push(field);
    }
  }
  if (!replaced) fields.push(selection);
  return "?" + fields.join("&");
}

/** Native names remain recognizable in every language. Changing locale keeps the current record and form. */
export function LanguageSelector({
  className = "language-selector",
  id,
  showLabel = false,
}: {
  className?: string;
  id?: string;
  showLabel?: boolean;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const { t, locale } = useI18n();
  const location = useLocation();
  const navigationState: unknown = location.state;
  const navigate = useNavigate();
  return (
    <label className={className} htmlFor={inputId}>
      <span className={showLabel ? undefined : "sr-only"}>{t("language")}</span>
      <span className="language-select-control">
        <select
          id={inputId}
          name="language"
          value={locale}
          onChange={(event) => {
            const next = normalizeLocale(event.target.value);
            if (!next) return;
            document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
            void navigate(
              {
                pathname: location.pathname,
                search: selectedSearch(location.search, next),
                hash: location.hash,
              },
              {
                replace: true,
                preventScrollReset: true,
                state: navigationState,
              },
            );
          }}
        >
          {Object.entries(LOCALE_NAMES).map(([code, name]) => (
            <option
              key={code}
              value={code}
              lang={code}
              dir={code === "ar" ? "rtl" : "ltr"}
            >
              {name}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
