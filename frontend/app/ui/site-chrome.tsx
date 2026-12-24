import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useImageFailureRef } from "./image-failure";
import { gameThumbnail } from "../catalog/game-thumbnail";
import { Link, useLocation } from "../portal-router";
import { pageClearedEvent } from "../identity/portal";
import { BrandLogo } from "../brand/brand";
import {
  headerServiceHref,
  lastServiceGame,
  rememberServiceGame,
  serviceChoices,
  serviceHref,
  type NavGame,
} from "../experience/navigation";
import { contactLinks } from "../site/contact-config";
import { type ServiceKind } from "../catalog/public-discovery";
import { Icon } from "./icon";
import { useAnchoredPopover } from "./popover-anchor";
import discord from "../brand/social/discord.svg";
import whatsapp from "../brand/social/whatsapp.svg";
import instagram from "../brand/social/instagram.svg";
import "./nav-link.css";
import "./site-chrome.css";
import { useI18n } from "../i18n/provider";
import { HeaderLanguage, LanguageSelector } from "../i18n/selector";

const serviceEntries: { kind: ServiceKind; label: string }[] = [
  { kind: "boost", label: "Boosting" },
  { kind: "shop", label: "Shop" },
  { kind: "accounts", label: "Accounts" },
  { kind: "news", label: "News" },
];

function useServices() {
  const { t } = useI18n("ui");
  return serviceEntries.map((service) => ({
    ...service,
    label: t(`navigation.services.${service.kind}`, {
      defaultValue: service.label,
    }),
  }));
}

type ServiceLink = (typeof serviceEntries)[number] & {
  to: string;
  /** Two or more live games offer it: ask which (03 §2.2). */
  choices: NavGame[] | null;
};

function currentGameSlug(pathname: string) {
  return /^\/games\/([a-z][a-z0-9-]{0,79})(?:\/|$)/.exec(pathname)?.[1] ?? null;
}

/** Links inside a popover close it, so client navigation never leaves it open. */
function closeContainingPopover(event: MouseEvent<HTMLElement>) {
  const popover = event.currentTarget.closest<HTMLElement>("[popover]");
  if (popover && typeof popover.hidePopover === "function") {
    try {
      popover.hidePopover();
    } catch {
      // Already hidden.
    }
  }
}

function sectionCurrent(pathname: string, service: ServiceKind) {
  return service === "boost"
    ? /^\/games\/[^/]+\/(services|packages|boosting)(\/|$)/.test(pathname)
    : pathname.split("/")[1] === "games" && pathname.split("/")[3] === service;
}

function GameThumb({ game }: { game: NavGame }) {
  // Asset 3: a game's approved kit thumbnail (#374), as the 64 × 64 centre-square crop
  // the owner kept (A-Q5). Card #370: never catalog art; a game without an
  // approved thumbnail shows its name alone.
  const thumbnail = gameThumbnail(game.slug, game.art);
  // R-030: a picture that fails leaves the plain tile, never a broken glyph.
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  if (!thumbnail) return null;
  return (
    <span className="nav-game-thumb" aria-hidden="true">
      {!failed && (
        <picture>
          <source type="image/avif" srcSet={thumbnail.avif} />
          <img
            src={thumbnail.src}
            srcSet={thumbnail.webp}
            alt=""
            width="64"
            height="64"
            loading="lazy"
            decoding="async"
            ref={settled}
            onError={fail}
          />
        </picture>
      )}
    </span>
  );
}

/**
 * "Shop for which game?" (03 §2.2): with two or more live games a header
 * service link opens this small popover. The game chosen last in this
 * session takes focus when it opens again.
 */
function ServiceGamesMenu({ link }: { link: ServiceLink }) {
  const { t } = useI18n("ui");
  const id = `service-games-${link.kind}`;
  useAnchoredPopover(id);
  useEffect(() => {
    const menu = document.getElementById(id);
    if (!menu) return;
    const toggled = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      const trigger = document.querySelector<HTMLElement>(
        `[popovertarget="${id}"]`,
      );
      if (trigger) {
        // Page coordinates from the inline start, as the list is absolute.
        const box = trigger.getBoundingClientRect();
        const rtl = getComputedStyle(trigger).direction === "rtl";
        const start = rtl
          ? document.documentElement.clientWidth - box.right
          : box.left;
        menu.style.setProperty(
          "--menu-x",
          `${String(Math.round(start + (rtl ? -scrollX : scrollX)))}px`,
        );
      }
      const last = lastServiceGame();
      const links = Array.from(menu.querySelectorAll<HTMLElement>("a[href]"));
      (links.find((item) => item.dataset.game === last) ?? links[0])?.focus();
    };
    menu.addEventListener("toggle", toggled);
    return () => {
      menu.removeEventListener("toggle", toggled);
    };
  }, [id]);
  return (
    <div
      id={id}
      className="service-games-menu"
      popover="auto"
      role="dialog"
      aria-labelledby={`${id}-title`}
    >
      <p id={`${id}-title`} className="service-games-title">
        {t("navigation.chooseServiceGame", {
          service: link.label,
          defaultValue: "{{service}} for which game?",
        })}
      </p>
      <ul>
        {(link.choices ?? []).map((game) => (
          <li key={game.slug}>
            <Link
              className="service-games-row"
              data-game={game.slug}
              to={serviceHref(game.slug, link.kind)}
              onClick={(event) => {
                rememberServiceGame(game.slug);
                closeContainingPopover(event);
              }}
            >
              <GameThumb game={game} />
              <span>{game.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The menu sheet is a popover so it opens before hydration. After hydration
 * it behaves as a modal sheet (DESIGN §6.4): focus moves in, the rest of the
 * page is inert, page scrolling stops, and focus returns to Menu on close.
 */
function useModalSheet(id: string) {
  useEffect(() => {
    const sheet = document.getElementById(id);
    if (!sheet) return;
    let restore: (() => void) | null = null;
    const onToggle = (event: Event) => {
      const open = (event as ToggleEvent).newState === "open";
      if (open && !restore) {
        // WebKit does not focus buttons on click, so name the trigger.
        const trigger =
          document.querySelector<HTMLElement>('[popovertarget="site-menu"]') ??
          (document.activeElement as HTMLElement | null);
        const header = sheet.closest(".site-header");
        const outside = [
          ...Array.from(document.body.children),
          ...(header ? Array.from(header.children) : []),
        ].filter(
          (element): element is HTMLElement =>
            element instanceof HTMLElement &&
            element !== header &&
            element !== sheet &&
            !element.contains(sheet),
        );
        for (const element of outside) element.inert = true;
        document.documentElement.classList.add("sheet-open");
        const close = sheet.querySelector<HTMLElement>(".site-menu-close");
        close?.focus();
        // Keep focus inside the sheet in every engine (DESIGN §9, 2.1.2):
        // whatever the browser's Tab order, focus that lands outside the
        // sheet returns to it. Shift+Tab out lands on the last control.
        let backwards = false;
        const direction = (key: globalThis.KeyboardEvent) => {
          backwards = key.key === "Tab" && key.shiftKey;
        };
        const contain = (event: globalThis.FocusEvent) => {
          const target = event.target as Node | null;
          if (!target || sheet.contains(target)) return;
          const items = Array.from(
            sheet.querySelectorAll<HTMLElement>("a[href], button, select"),
          ).filter((item) => item.offsetParent !== null);
          (backwards ? items.at(-1) : (close ?? items[0]))?.focus();
        };
        document.addEventListener("keydown", direction, true);
        document.addEventListener("focusin", contain);
        restore = () => {
          document.removeEventListener("keydown", direction, true);
          document.removeEventListener("focusin", contain);
          for (const element of outside) element.inert = false;
          document.documentElement.classList.remove("sheet-open");
          if (trigger?.isConnected) trigger.focus();
        };
      } else if (!open && restore) {
        restore();
        restore = null;
      }
    };
    sheet.addEventListener("toggle", onToggle);
    // The page under it closed (#920): the sheet goes too, at once, and the
    // page's notice takes the focus instead of Menu.
    const onCleared = () => {
      // Opened before hydration, it has no restore.
      if (!restore && !sheet.matches(":popover-open")) return;
      restore?.();
      restore = null;
      if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
      sheet.hidePopover();
    };
    window.addEventListener(pageClearedEvent, onCleared);
    // At 1024+ the sheet is not the navigation: close it (and release the
    // page) if the viewport grows while it is open, e.g. on rotation.
    const wide =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(min-width: 1024px)")
        : null;
    const onWide = () => {
      if (wide?.matches && sheet.matches(":popover-open")) sheet.hidePopover();
    };
    wide?.addEventListener("change", onWide);
    return () => {
      sheet.removeEventListener("toggle", onToggle);
      window.removeEventListener(pageClearedEvent, onCleared);
      wide?.removeEventListener("change", onWide);
      restore?.();
    };
  }, [id]);
}

function SiteMenu({
  serviceLinks,
  gamesCurrent,
  isCurrent,
}: {
  serviceLinks: ServiceLink[];
  gamesCurrent: boolean;
  isCurrent: (kind: ServiceKind) => boolean;
}) {
  const { t } = useI18n("ui");
  useModalSheet("site-menu");
  return (
    <div
      id="site-menu"
      className="site-menu"
      popover="auto"
      aria-label={t("navigation.menu", { defaultValue: "Menu" })}
      role="dialog"
      aria-modal="true"
    >
      <div className="site-menu-head">
        <span className="site-menu-title">
          {t("navigation.menu", { defaultValue: "Menu" })}
        </span>
        <button
          type="button"
          className="btn icon-btn site-menu-close"
          data-variant="quiet"
          popoverTarget="site-menu"
          popoverTargetAction="hide"
          aria-label={t("navigation.closeMenu", { defaultValue: "Close menu" })}
        >
          <Icon name="x" />
        </button>
      </div>
      {/* §7.2: the sheet holds the header's own destinations. */}
      <nav
        aria-label={t("navigation.menuDestinations", {
          defaultValue: "Menu destinations",
        })}
        className="site-menu-body"
      >
        <ul className="site-menu-rows">
          <li>
            <Link
              to="/games"
              className="navl"
              aria-current={gamesCurrent ? "page" : undefined}
              onClick={closeContainingPopover}
            >
              {t("navigation.games", { defaultValue: "Games" })}
            </Link>
          </li>
          {serviceLinks.map((link) => (
            <li key={link.kind}>
              <Link
                to={link.to}
                className="navl"
                aria-current={isCurrent(link.kind) ? "page" : undefined}
                onClick={closeContainingPopover}
              >
                {link.label}
              </Link>
            </li>
          ))}
          <li className="site-menu-signed-out">
            <Link to="/login" className="navl" onClick={closeContainingPopover}>
              {t("navigation.signIn", { defaultValue: "Sign in" })}
            </Link>
          </li>
        </ul>
        {/* Signed in, the account chunk adds Messages, the account and
            Sign out here (account/activity-panel.tsx). */}
        <div id="customer-menu-slot" />
        <LanguageSelector showLabel />
      </nav>
    </div>
  );
}

type ChromeProps = {
  /** Root loader navigation; absent or null falls back to /games. */
  games?: readonly NavGame[] | null | undefined;
};

/** The homepage's selected game and its active services (card #456). */
export type HomeGame = { slug: string; services: readonly ServiceKind[] };

/**
 * The storefront header (DESIGN §7.2): logo and Games, Boosting, Shop,
 * Accounts, News at the inline start; language and Sign in, or the wallet,
 * bell, Messages and Account, at the end. Below 1024 one "Open menu"
 * button opens a sheet with the same destinations.
 */
export function SiteHeader({
  games: data,
  homeGame,
}: ChromeProps & {
  /** On `/` (and locale roots): the selected game, or null when there is
   * none or the listing failed. Undefined on every other page. */
  homeGame?: HomeGame | null | undefined;
} = {}) {
  const services = useServices();
  const { t } = useI18n("ui");
  const { pathname } = useLocation();
  const games = data ?? [];
  const slug = currentGameSlug(pathname);
  // Booster pages carry the staff shell (CustomerShell, ui/staff-frame).
  const booster = /^\/booster(\/|$)/.test(pathname);
  // Card #456: on `/` only the selected game's active services, straight to
  // that game, with no popover and no fallback to other games.
  const serviceLinks: ServiceLink[] = services.flatMap((service) => {
    if (homeGame !== undefined)
      return homeGame?.services.includes(service.kind)
        ? [
            {
              ...service,
              to: serviceHref(homeGame.slug, service.kind),
              choices: null,
            },
          ]
        : [];
    const to = headerServiceHref(games, service.kind, slug);
    return to
      ? [{ ...service, to, choices: serviceChoices(games, service.kind, slug) }]
      : [];
  });
  const isCurrent = (kind: ServiceKind) => sectionCurrent(pathname, kind);
  // The canvas marks Games on the directory and on a game's own pages
  // unless one of its services is the current link.
  const gamesCurrent =
    /^\/games(\/|$)/.test(pathname) &&
    !services.some((service) => isCurrent(service.kind));
  if (booster) return null;
  return (
    <header className="site-header" data-portal-header="customer">
      <div className="wrap site-header-inner">
        <div className="site-header-start">
          <Link
            className="brand"
            to="/"
            aria-label={t("navigation.homeBrand", {
              defaultValue: "PLAYORA home",
            })}
          >
            <BrandLogo />
          </Link>
          <nav
            aria-label={t("navigation.mainNavigation", {
              defaultValue: "Main navigation",
            })}
            className="primary-nav"
          >
            <ul>
              <li>
                <Link
                  className="navl"
                  to="/games"
                  aria-current={gamesCurrent ? "page" : undefined}
                >
                  {t("navigation.games", { defaultValue: "Games" })}
                </Link>
              </li>
              {serviceLinks.map((link) => (
                <li key={link.kind}>
                  {link.choices ? (
                    <button
                      type="button"
                      className="navl"
                      popoverTarget={`service-games-${link.kind}`}
                      aria-haspopup="dialog"
                    >
                      {link.label} <Icon name="caret-down" size="sm" />
                    </button>
                  ) : (
                    <Link
                      className="navl"
                      to={link.to}
                      aria-current={isCurrent(link.kind) ? "page" : undefined}
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="header-actions">
          <HeaderLanguage />
          <div id="customer-wallet-slot" />
          <div id="customer-activity-slot" />
          <Link
            className="btn header-sign-in"
            data-variant="secondary"
            to="/login"
          >
            {t("navigation.signIn", { defaultValue: "Sign in" })}
          </Link>
          <button
            type="button"
            className="btn icon-btn menu-button"
            data-variant="quiet"
            popoverTarget="site-menu"
            aria-haspopup="dialog"
            aria-label={t("navigation.openMenu", {
              defaultValue: "Open menu",
            })}
          >
            <Icon name="list" />
          </button>
        </div>
      </div>
      {serviceLinks
        .filter((link) => link.choices)
        .map((link) => (
          <ServiceGamesMenu key={link.kind} link={link} />
        ))}
      <SiteMenu
        serviceLinks={serviceLinks}
        gamesCurrent={gamesCurrent}
        isCurrent={isCurrent}
      />
    </header>
  );
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <nav aria-label={title} className="footer-column">
      <h2 className="footer-heading">{title}</h2>
      <ul>{children}</ul>
    </nav>
  );
}

/**
 * The storefront footer (DESIGN §7.3): a sunken band with the logo, one
 * line, the social tiles and the language, beside four link columns.
 * Workspace and sign-in pages have none (root.tsx).
 */
export function SiteFooter({ games: data }: ChromeProps = {}) {
  const services = useServices();
  const { t } = useI18n("ui");
  const games = data ?? [];
  const link = (kind: ServiceKind) => headerServiceHref(games, kind, null);
  const first = games.find((game) => game.live);
  // Only the channels this build is configured with.
  const channels = (
    [
      ["Discord", discord, contactLinks.discord],
      ["WhatsApp", whatsapp, contactLinks.whatsapp],
      ["Instagram", instagram, contactLinks.instagram],
    ] as const
  ).flatMap(([name, icon, href]) => (href ? [{ name, icon, href }] : []));
  const service = (kind: ServiceKind) => {
    const to = link(kind);
    const entry = services.find((item) => item.kind === kind);
    return to && entry ? (
      <li>
        <Link to={to}>{entry.label}</Link>
      </li>
    ) : null;
  };
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-grid">
        <div className="footer-brand">
          <BrandLogo />
          <p>
            {/* PLAYORA answers around the clock (owner, 13 December 2026).
                Each language joins the two sentences its own way. */}
            {t("navigation.footerAbout", {
              defaultValue: "{{tagline}} {{support}}",
              tagline: t("navigation.footerTagline", {
                defaultValue:
                  "Boosts, in-game items and accounts for competitive players.",
              }),
              support: t("navigation.footerSupport", {
                defaultValue: "Support answers 24/7.",
              }),
            })}
          </p>
          {channels.length > 0 && (
            <ul className="footer-social">
              {channels.map(({ name, icon, href }) => (
                <li key={name}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t("navigation.socialChannel", {
                      channel: name,
                      defaultValue:
                        "PLAYORA on {{channel}} (opens in a new tab)",
                    })}
                  >
                    <img src={icon} alt="" width="20" height="20" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <HeaderLanguage id="footer-language-menu" footer />
          {/* #373: the non-affiliation notice (card #372 wording). */}
          <p className="footer-marks">
            {t("navigation.footerGameMarks", {
              defaultValue:
                "Game names and marks belong to their owners. PLAYORA is not affiliated with or endorsed by the game publishers.",
            })}
          </p>
        </div>
        <div className="footer-columns">
          <FooterColumn
            title={t("navigation.games", { defaultValue: "Games" })}
          >
            <li>
              <Link to="/games">
                {t("navigation.allGames", { defaultValue: "All games" })}
              </Link>
            </li>
            {first && (
              <li>
                <Link to={`/games/${first.slug}`}>{first.name}</Link>
              </li>
            )}
            {first && (
              <li>
                <Link to={`/games/${first.slug}/reviews`}>
                  {t("navigation.reviews", { defaultValue: "Reviews" })}
                </Link>
              </li>
            )}
            {link("news") && (
              <li>
                <Link to={link("news") ?? "/games"}>
                  {t("navigation.newsGuides", {
                    defaultValue: "News & guides",
                  })}
                </Link>
              </li>
            )}
          </FooterColumn>
          <FooterColumn
            title={t("navigation.buySell", { defaultValue: "Buy and sell" })}
          >
            {service("boost")}
            {service("shop")}
            {service("accounts")}
            <li>
              <Link to="/sell">
                {t("navigation.sellAnAccount", {
                  defaultValue: "Sell an account",
                })}
              </Link>
            </li>
          </FooterColumn>
          <FooterColumn title={t("navigation.help", { defaultValue: "Help" })}>
            <li>
              <Link to="/how-it-works">
                {t("navigation.howItWorks", {
                  defaultValue: "How PLAYORA works",
                })}
              </Link>
            </li>
            <li>
              <Link to="/contact">
                {t("navigation.contact", { defaultValue: "Contact" })}
              </Link>
            </li>
            <li>
              <Link to="/support">
                {t("navigation.messages", { defaultValue: "Messages" })}
              </Link>
            </li>
          </FooterColumn>
          <FooterColumn
            title={t("navigation.policies", { defaultValue: "Policies" })}
          >
            <li>
              <Link to="/terms">
                {t("navigation.termsAndPolicies", {
                  defaultValue: "Terms and policies",
                })}
              </Link>
            </li>
            <li>
              <Link to="/privacy">
                {t("navigation.dataPrivacy", {
                  defaultValue: "Your data & privacy",
                })}
              </Link>
            </li>
          </FooterColumn>
        </div>
      </div>
    </footer>
  );
}
