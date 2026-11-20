import { useId } from "react";
import { useLocation, useNavigate } from "../portal-router";
import { LOCALE_COOKIE, LOCALE_NAMES, normalizeLocale } from "./locale";
import { useI18n } from "./provider";

/** Native names remain recognizable in every language. Changing locale keeps the current record and form. */
export function LanguageSelector({
  className = "language-selector",
  id,
}: {
  className?: string;
  id?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const { t, locale } = useI18n();
  const location = useLocation();
  const navigationState: unknown = location.state;
  const navigate = useNavigate();
  return (
    <label className={className} htmlFor={inputId}>
      <span>{t("language")}</span>
      <select
        id={inputId}
        name="language"
        value={locale}
        onChange={(event) => {
          const next = normalizeLocale(event.target.value);
          if (!next) return;
          const search = new URLSearchParams(location.search);
          search.set("lang", next);
          document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
          void navigate(
            {
              pathname: location.pathname,
              search: `?${search.toString()}`,
              hash: location.hash,
            },
            { replace: true, preventScrollReset: true, state: navigationState },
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
    </label>
  );
}
