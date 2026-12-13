import { useEffect, useId, type MouseEvent } from "react";
import { useLocation, useNavigate } from "../portal-router";
import { Icon } from "../ui/icon";
import { useAnchoredPopover } from "../ui/popover-anchor";
import { tooltipDismissal } from "../ui/tooltip-dismissal";
import {
  LOCALE_COOKIE,
  LOCALE_ENTRIES,
  localeDirection,
  localePrefix,
  normalizeLocale,
  type Locale,
} from "./locale";
import { useI18n } from "./provider";

/** Replace only the language field, keeping opaque order keys and other query bytes intact. */
function selectedSearch(search: string, locale: Locale | null) {
  const selection = locale ? `lang=${locale}` : "";
  const fields: string[] = [];
  let replaced = false;
  for (const field of search.slice(1).split("&")) {
    if (!field) continue;
    if (new URLSearchParams("?" + field).has("lang")) {
      if (!replaced && selection) fields.push(selection);
      replaced = true;
    } else {
      fields.push(field);
    }
  }
  if (!replaced && selection) fields.push(selection);
  return fields.length ? "?" + fields.join("&") : "";
}

/** EN, AR, ZH…: identifiers, never translated. */
export function localeCode(locale: Locale) {
  return locale.slice(0, 2).toUpperCase();
}

export function remember(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
}

/**
 * The same page in another language. Storefront: another path prefix, so the
 * page loads again (unsaved forms keep their leave-page warning). Staff hosts:
 * the `lang` query, which keeps the record and its unsaved form mounted.
 */
function useLanguageChange() {
  const { pathMode } = useI18n();
  const location = useLocation();
  const navigationState: unknown = location.state;
  const navigate = useNavigate();
  // English goes through `/en`, which saves the choice on the server, so the
  // link works the same in a new tab or before the page has hydrated.
  const href = (next: Locale) =>
    pathMode
      ? `${next === "en" ? "/en" : localePrefix(next)}${location.pathname === "/" ? "" : location.pathname}${selectedSearch(location.search, null)}${location.hash}`
      : `${location.pathname}${selectedSearch(location.search, next)}${location.hash}`;
  const go = (next: Locale) => {
    remember(next);
    if (pathMode) {
      window.location.assign(href(next));
      return;
    }
    void navigate(
      {
        pathname: location.pathname,
        search: selectedSearch(location.search, next),
        hash: location.hash,
      },
      { replace: true, preventScrollReset: true, state: navigationState },
    );
  };
  return { href, go, pathMode };
}

/** Native names remain recognizable in every language. */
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
  const { go } = useLanguageChange();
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
            if (next) go(next);
          }}
        >
          {LOCALE_ENTRIES.map(([code, name]) => (
            <option
              key={code}
              value={code}
              lang={code}
              dir={localeDirection(code)}
            >
              {name}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}

/**
 * Header language control: globe and code, opening a list of real links
 * (crawlable, and working before hydration). It mirrors "Shop for which game?".
 */
export function HeaderLanguage({
  id = "language-menu",
  footer = false,
}: {
  id?: string;
  /** The footer's small secondary button naming the language (§7.3). */
  footer?: boolean;
}) {
  const { t, locale } = useI18n();
  const { href, go } = useLanguageChange();
  // The footer copy opens near the bottom of the window, so it may open up.
  useAnchoredPopover(id);
  useEffect(() => {
    const menu = document.getElementById(id);
    const trigger = document.querySelector<HTMLElement>(
      `[popovertarget="${id}"]`,
    );
    if (!menu || !trigger) return;
    const toggled = (event: Event) => {
      // Focus returns to the trigger on close; its tooltip stays hidden.
      if ((event as ToggleEvent).newState !== "open") {
        trigger.setAttribute("data-tooltip-dismissed", "");
        return;
      }
      // The panel ends under the trigger's inline end, inside the page margin.
      const page = document.documentElement.clientWidth;
      const box = trigger.getBoundingClientRect();
      const wrap = trigger.closest(".wrap")?.getBoundingClientRect() ?? box;
      const rtl = getComputedStyle(trigger).direction === "rtl";
      const end = rtl ? box.left : page - box.right;
      const margin = rtl ? page - wrap.right : wrap.left;
      const room = page - menu.getBoundingClientRect().width - margin;
      // Page coordinates (the list is absolute): undo any sideways scroll.
      const shift = rtl ? scrollX : -scrollX;
      menu.style.setProperty(
        "--menu-end",
        `${String(Math.round(Math.max(0, Math.min(end, room)) + shift))}px`,
      );
      menu.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    };
    // Tabbing out of the list closes it, as leaving a menu would.
    const left = (event: FocusEvent) => {
      const next = event.relatedTarget as Node | null;
      if (next && !menu.contains(next) && next !== trigger) menu.hidePopover();
    };
    menu.addEventListener("toggle", toggled);
    menu.addEventListener("focusout", left);
    return () => {
      menu.removeEventListener("toggle", toggled);
      menu.removeEventListener("focusout", left);
    };
  }, [id]);
  const choose = (event: MouseEvent<HTMLAnchorElement>, next: Locale) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey)
      return;
    event.preventDefault();
    event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    // Picking the shown language is still an explicit choice worth keeping.
    if (next === locale) remember(next);
    else go(next);
  };
  return (
    <>
      <button
        type="button"
        className={footer ? "btn footer-language" : "navl header-language"}
        data-variant={footer ? "secondary" : undefined}
        data-size={footer ? "sm" : undefined}
        popoverTarget={id}
        aria-label={t("languageTrigger", {
          language: LOCALE_ENTRIES.find(([code]) => code === locale)?.[1],
          code: localeCode(locale),
          defaultValue: "Language: {{language}} ({{code}})",
        })}
        data-tooltip={t("language")}
        {...tooltipDismissal}
      >
        <Icon name="globe-simple" />
        <span className="header-language-code" aria-hidden="true">
          {footer ? (
            LOCALE_ENTRIES.find(([code]) => code === locale)?.[1]
          ) : (
            <span dir="ltr">{localeCode(locale)}</span>
          )}
          <Icon name="caret-down" size="sm" />
        </span>
      </button>
      <div
        id={id}
        className="service-games-menu language-menu"
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-title`}
      >
        <p id={`${id}-title`} className="service-games-title">
          {t("language")}
        </p>
        <ul>
          {LOCALE_ENTRIES.map(([code, name]) => (
            <li key={code}>
              {/* A document link on purpose: each language has its own URL. */}
              <a
                className="service-games-row language-menu-row"
                href={href(code)}
                hrefLang={code}
                lang={code}
                aria-current={code === locale ? "true" : undefined}
                onClick={(event) => {
                  choose(event, code);
                }}
              >
                <span dir={localeDirection(code)}>{name}</span>
                {code === locale && <Icon name="check" size="sm" />}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
