import {
  useCallback,
  useEffect,
  useId,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useImageFailureRef } from "./image-failure";
import { gameThumbnail } from "../catalog/game-thumbnail";
import { Link, NavLink, useLocation } from "../portal-router";
import { BrandLogo } from "../brand/brand";
import {
  headerServiceHref,
  lastServiceGame,
  rememberServiceGame,
  serviceChoices,
  serviceHref,
  type NavGame,
} from "../experience/navigation";
import { contactEmail, contactLinks } from "../site/contact-config";
import type { ServiceKind } from "../catalog/public-discovery";
import { cardArtwork } from "../catalog/artwork";
import { Icon, type IconName } from "./icon";
import symbol from "./primitives/playora-symbol.svg";
import "./site-chrome.css";
import { useI18n } from "../i18n/provider";
import { LanguageSelector } from "../i18n/selector";

const serviceEntries: { kind: ServiceKind; label: string; icon: IconName }[] = [
  { kind: "boost", label: "Boosting", icon: "lightning" },
  { kind: "shop", label: "Shop", icon: "storefront" },
  { kind: "accounts", label: "Accounts", icon: "user-square" },
  { kind: "news", label: "News", icon: "newspaper" },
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

function isLoginPage(pathname: string) {
  return ["/login", "/admin/login", "/booster/login"].includes(
    pathname.replace(/\/$/, ""),
  );
}

function sectionCurrent(pathname: string, service: ServiceKind) {
  return service === "boost"
    ? /^\/games\/[^/]+\/(services|packages|boosting)(\/|$)/.test(pathname)
    : pathname.split("/")[1] === "games" && pathname.split("/")[3] === service;
}

function GameThumb({ game }: { game: NavGame }) {
  // Asset 3: a game's licensed thumbnail, as the 64 × 64 centre-square crop
  // the owner kept (A-Q5); otherwise its catalog art, as before.
  const thumbnail = gameThumbnail(game.slug);
  // R-030: a picture that fails leaves the plain tile, never a broken glyph.
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  return (
    <span className="nav-game-thumb" aria-hidden="true">
      {failed ? null : thumbnail ? (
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
      ) : game.asset ? (
        <img
          src={cardArtwork(game.asset)}
          alt=""
          width="64"
          height="64"
          loading="lazy"
          decoding="async"
          ref={settled}
          onError={fail}
        />
      ) : null}
    </span>
  );
}

function GamesMenu({ games }: { games: readonly NavGame[] }) {
  const services = useServices();
  const { t } = useI18n("ui");
  const live = games.filter((game) => game.live);
  const later = games.filter((game) => !game.live);
  return (
    <div id="games-menu" className="games-menu" popover="auto">
      <div className="wrap games-menu-inner">
        <ul
          className="games-menu-live"
          aria-label={t("navigation.availableGames", {
            defaultValue: "Available games",
          })}
        >
          {live.map((game) => (
            <li key={game.slug} className="games-menu-row">
              <Link
                className="games-menu-game"
                to={`/games/${game.slug}`}
                onClick={closeContainingPopover}
              >
                <GameThumb game={game} />
                <span>{game.name}</span>
              </Link>
              <ul
                className="games-menu-services"
                aria-label={t("navigation.gameServices", {
                  game: game.name,
                  defaultValue: "{{game}} services",
                })}
              >
                {services
                  .filter((service) => game.services.includes(service.kind))
                  .map((service) => (
                    <li key={service.kind}>
                      <Link
                        className="standalone-link"
                        to={serviceHref(game.slug, service.kind)}
                        onClick={closeContainingPopover}
                      >
                        {service.label}
                      </Link>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
        <div className="games-menu-later">
          {later.length > 0 && (
            <p>
              <span className="games-menu-later-label">
                {t("navigation.moreGames", {
                  defaultValue: "More games coming:",
                })}
              </span>{" "}
              {later.map((game) => game.name).join(", ")}
            </p>
          )}
          <Link
            className="standalone-link"
            to="/games"
            onClick={closeContainingPopover}
          >
            {t("navigation.allGames", { defaultValue: "All games" })}{" "}
            <Icon name="arrow-right" size="sm" directional />
          </Link>
        </div>
      </div>
    </div>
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
  useEffect(() => {
    const menu = document.getElementById(id);
    if (!menu) return;
    const toggled = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      const trigger = document.querySelector<HTMLElement>(
        `[popovertarget="${id}"]`,
      );
      if (trigger)
        menu.style.setProperty(
          "--menu-x",
          `${String(Math.round(trigger.getBoundingClientRect().left))}px`,
        );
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
      wide?.removeEventListener("change", onWide);
      restore?.();
    };
  }, [id]);
}

function SiteMenu({
  games,
  serviceLinks,
  isCurrent,
}: {
  games: readonly NavGame[];
  serviceLinks: ServiceLink[];
  isCurrent: (kind: ServiceKind) => boolean;
}) {
  const { t } = useI18n("ui");
  useModalSheet("site-menu");
  const live = games.filter((game) => game.live);
  const row = (
    to: string,
    icon: ReactNode,
    label: string,
    current?: boolean,
  ) => (
    <Link
      to={to}
      className="site-menu-row"
      aria-current={current ? "page" : undefined}
      onClick={closeContainingPopover}
    >
      <span className="site-menu-slot" aria-hidden="true">
        {icon}
      </span>
      <span>{label}</span>
    </Link>
  );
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
          className="icon-button site-menu-close"
          popoverTarget="site-menu"
          popoverTargetAction="hide"
          aria-label={t("navigation.closeMenu", { defaultValue: "Close menu" })}
        >
          <Icon name="x" />
        </button>
      </div>
      <nav
        aria-label={t("navigation.menuDestinations", {
          defaultValue: "Menu destinations",
        })}
        className="site-menu-body"
      >
        <ul className="site-menu-rows">
          {live.map((game) => (
            <li key={game.slug}>
              <NavLink
                end
                to={`/games/${game.slug}`}
                className="site-menu-row"
                onClick={closeContainingPopover}
              >
                <span className="site-menu-slot" aria-hidden="true">
                  <GameThumb game={game} />
                </span>
                <span>{game.name}</span>
              </NavLink>
            </li>
          ))}
          {serviceLinks.map((link) => (
            <li key={link.kind}>
              {row(
                link.to,
                <Icon name={link.icon} size="lg" />,
                link.label,
                isCurrent(link.kind),
              )}
            </li>
          ))}
          <li>
            <NavLink
              end
              to="/games"
              className="site-menu-row"
              onClick={closeContainingPopover}
            >
              <span className="site-menu-slot" aria-hidden="true">
                <Icon name="game-controller" size="lg" />
              </span>
              <span>
                {t("navigation.allGames", { defaultValue: "All games" })}
              </span>
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/contact"
              className="site-menu-row"
              onClick={closeContainingPopover}
            >
              <span className="site-menu-slot" aria-hidden="true">
                <Icon name="question" size="lg" />
              </span>
              <span>{t("navigation.help", { defaultValue: "Help" })}</span>
            </NavLink>
          </li>
          <li className="site-menu-signed-out">
            {row(
              "/login",
              <Icon name="sign-in" size="lg" />,
              t("navigation.signIn", { defaultValue: "Sign in" }),
            )}
          </li>
          <li className="site-menu-signed-in">
            {row(
              "/account",
              <Icon name="user-circle" size="lg" />,
              t("navigation.yourAccount", { defaultValue: "Your account" }),
            )}
          </li>
        </ul>
        <LanguageSelector showLabel />
      </nav>
    </div>
  );
}

/** The portal mark: the logo, and the symbol for narrow workspace headers. */
function PortalMark() {
  return (
    <>
      <BrandLogo />
      <img
        className="brand-symbol"
        src={symbol}
        alt=""
        width="32"
        height="32"
      />
    </>
  );
}

function BoosterHeader({ entry }: { entry: boolean }) {
  const { t } = useI18n("ui");
  return (
    <header className="site-header" data-portal-header="booster">
      <div className="wrap site-header-inner">
        <Link
          className="brand"
          to="/booster"
          aria-label={t("navigation.boosterBrand", {
            defaultValue: "PLAYORA booster workspace",
          })}
        >
          <PortalMark />
        </Link>
        {entry && <LanguageSelector />}
        <span className="workspace-label">
          {t("navigation.boosterWorkspace", {
            defaultValue: "Booster workspace",
          })}
        </span>
        {/* §7.1: portal mark, wallet chip, bell and avatar menu; navigation
            lives in the rail, the top tabs or the bottom bar. */}
        {!entry && (
          <div className="header-actions">
            <div id="customer-wallet-slot" />
            <div id="customer-activity-slot" />
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * WCAG 1.4.13 for the icon-only Help tooltip: Escape hides it whether it was
 * opened by focus or by hover; it returns on the next hover or focus.
 */
const tooltipDismissal = {
  onKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.key === "Escape")
      event.currentTarget.setAttribute("data-tooltip-dismissed", "");
  },
  onBlur(event: FocusEvent<HTMLAnchorElement>) {
    event.currentTarget.removeAttribute("data-tooltip-dismissed");
  },
  onMouseEnter(event: MouseEvent<HTMLAnchorElement>) {
    const link = event.currentTarget;
    const escape = (key: globalThis.KeyboardEvent) => {
      if (key.key === "Escape") link.setAttribute("data-tooltip-dismissed", "");
    };
    document.addEventListener("keydown", escape);
    link.addEventListener(
      "mouseleave",
      () => {
        document.removeEventListener("keydown", escape);
        link.removeAttribute("data-tooltip-dismissed");
      },
      { once: true },
    );
  },
};

type ChromeProps = {
  /** Root loader navigation; absent or null falls back to /games. */
  games?: readonly NavGame[] | null | undefined;
};

export function SiteHeader({ games: data }: ChromeProps = {}) {
  const services = useServices();
  const { t } = useI18n("ui");
  const { pathname } = useLocation();
  const games = data ?? [];
  if (pathname.startsWith("/booster"))
    return <BoosterHeader entry={isLoginPage(pathname)} />;
  const slug = currentGameSlug(pathname);
  // R-038: on a game's pages the game bar carries the sections, so the site
  // header keeps only the logo, Games, Help and the account (one underline).
  const serviceLinks: ServiceLink[] = (slug ? [] : services).flatMap(
    (service) => {
      const to = headerServiceHref(games, service.kind, slug);
      return to
        ? [
            {
              ...service,
              to,
              choices: serviceChoices(games, service.kind, slug),
            },
          ]
        : [];
    },
  );
  const isCurrent = (kind: ServiceKind) => sectionCurrent(pathname, kind);
  // On a game's pages (the hub too) the game bar carries the one underline
  // (R-038); "Games" is current only on the directory.
  const gamesCurrent = /^\/games\/?$/.test(pathname);
  return (
    <header className="site-header" data-portal-header="customer">
      <div className="wrap site-header-inner">
        <Link
          className="brand"
          to="/"
          aria-label={t("navigation.homeBrand", {
            defaultValue: "PLAYORA home",
          })}
        >
          <PortalMark />
        </Link>
        <nav
          aria-label={t("navigation.mainNavigation", {
            defaultValue: "Main navigation",
          })}
          className="primary-nav"
        >
          <ul>
            <li>
              {games.length > 0 ? (
                <button
                  type="button"
                  className="primary-nav-link"
                  popoverTarget="games-menu"
                  data-current={gamesCurrent || undefined}
                >
                  {t("navigation.games", { defaultValue: "Games" })}{" "}
                  <Icon name="caret-down" size="sm" />
                </button>
              ) : (
                <NavLink className="primary-nav-link" to="/games">
                  {t("navigation.games", { defaultValue: "Games" })}
                </NavLink>
              )}
            </li>
            {serviceLinks.map((link) => (
              <li key={link.kind}>
                {link.choices ? (
                  <button
                    type="button"
                    className="primary-nav-link"
                    popoverTarget={`service-games-${link.kind}`}
                    aria-haspopup="dialog"
                  >
                    {link.label} <Icon name="caret-down" size="sm" />
                  </button>
                ) : (
                  <Link
                    className="primary-nav-link"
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
        <div className="header-actions">
          <NavLink
            className="header-link header-help"
            to="/contact"
            data-tooltip={t("navigation.help", { defaultValue: "Help" })}
            {...tooltipDismissal}
          >
            <Icon name="question" />
            <span>{t("navigation.help", { defaultValue: "Help" })}</span>
          </NavLink>
          {isLoginPage(pathname) && (
            <LanguageSelector className="language-selector header-entry-language" />
          )}
          <div id="customer-wallet-slot" />
          <div id="customer-activity-slot" />
          <Link className="header-link header-sign-in" to="/login">
            <Icon name="sign-in" />
            <span>{t("navigation.signIn", { defaultValue: "Sign in" })}</span>
          </Link>
          <button
            type="button"
            className="header-link menu-button"
            popoverTarget="site-menu"
            aria-haspopup="dialog"
          >
            <Icon name="list" />
            <span>{t("navigation.menu", { defaultValue: "Menu" })}</span>
          </button>
        </div>
      </div>
      {games.length > 0 && <GamesMenu games={games} />}
      {serviceLinks
        .filter((link) => link.choices)
        .map((link) => (
          <ServiceGamesMenu key={link.kind} link={link} />
        ))}
      <SiteMenu
        games={games}
        serviceLinks={serviceLinks}
        isCurrent={isCurrent}
      />
    </header>
  );
}

function StaffFooter() {
  const { t } = useI18n("ui");
  return (
    <footer className="site-footer site-footer-compact">
      <div className="wrap site-footer-bar">
        <span>
          {t("navigation.administration", {
            defaultValue: "PLAYORA administration",
          })}
        </span>
        <nav
          aria-label={t("navigation.helpPolicies", {
            defaultValue: "Help and policies",
          })}
        >
          <Link to="/admin/support">
            {t("navigation.messages", { defaultValue: "Messages" })}
          </Link>
          <Link to="/admin/content">
            {t("navigation.siteContent", { defaultValue: "Site content" })}
          </Link>
        </nav>
      </div>
    </footer>
  );
}

function BoosterFooter() {
  const { t } = useI18n("ui");
  return (
    <footer className="site-footer site-footer-compact">
      <div className="wrap site-footer-bar">
        <span>
          {t("navigation.boosterBrand", {
            defaultValue: "PLAYORA booster workspace",
          })}
        </span>
        <nav
          aria-label={t("navigation.helpPolicies", {
            defaultValue: "Help and policies",
          })}
        >
          <Link to="/booster/orders">
            {t("navigation.assignmentConversations", {
              defaultValue: "Assignment conversations",
            })}
          </Link>
          <Link to="/terms">
            {t("navigation.termsPolicies", {
              defaultValue: "Terms & policies",
            })}
          </Link>
        </nav>
        <LanguageSelector showLabel />
      </div>
    </footer>
  );
}

/**
 * A footer group: a plain heading and list at 768+, a disclosure on phones
 * (DESIGN §7.3). Both headings exist; CSS shows the one for the width.
 */
function FooterGroup({
  title,
  label = title,
  children,
}: {
  title: string;
  label?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <nav aria-label={label} className="footer-column" data-open={open}>
      <h2 className="footer-heading">{title}</h2>
      <h2 className="footer-toggle-heading">
        <button
          type="button"
          className="footer-toggle"
          aria-expanded={open}
          aria-controls={`${id}-links`}
          onClick={() => {
            setOpen((value) => !value);
          }}
        >
          {title}
          <Icon name="caret-down" />
        </button>
      </h2>
      <ul id={`${id}-links`}>{children}</ul>
    </nav>
  );
}

export function SiteFooter({ games: data }: ChromeProps = {}) {
  const services = useServices();
  const { t } = useI18n("ui");
  const { pathname } = useLocation();
  const games = data ?? [];
  if (isLoginPage(pathname)) return null;
  if (pathname.startsWith("/admin")) return <StaffFooter />;
  if (pathname.startsWith("/booster")) return <BoosterFooter />;
  const serviceLinks = services.flatMap((service) => {
    const to = headerServiceHref(games, service.kind, null);
    return to ? [{ ...service, to }] : [];
  });
  const channels = [
    { href: contactLinks.discord, label: "Discord" },
    { href: contactLinks.whatsapp, label: "WhatsApp" },
    { href: contactLinks.instagram, label: "Instagram" },
  ].flatMap(({ href, label }) => (href ? [{ href, label }] : []));
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-grid">
        <div className="footer-brand">
          <BrandLogo />
          <p>
            {t("navigation.footerDescription", {
              defaultValue: "Boosting, accounts and in-game top-ups.",
            })}
          </p>
        </div>
        <FooterGroup
          title={t("navigation.servicesHeading", { defaultValue: "Services" })}
        >
          <li>
            <Link to="/games">
              {t("navigation.allGames", { defaultValue: "All games" })}
            </Link>
          </li>
          {serviceLinks.map((link) => (
            <li key={link.kind}>
              <Link to={link.to}>{link.label}</Link>
            </li>
          ))}
        </FooterGroup>
        <FooterGroup
          title={t("navigation.help", { defaultValue: "Help" })}
          label={t("navigation.helpPolicies", {
            defaultValue: "Help and policies",
          })}
        >
          <li>
            <Link to="/contact">
              {t("navigation.contactSupport", {
                defaultValue: "Contact and support",
              })}
            </Link>
          </li>
          <li>
            <Link to="/how-it-works">
              {t("navigation.howItWorks", {
                defaultValue: "How PLAYORA works",
              })}
            </Link>
          </li>
          <li>
            <Link to="/support">
              {t("navigation.yourMessages", { defaultValue: "Your messages" })}
            </Link>
          </li>
          <li>
            {/* The address alone fits one line in the footer column; the
                link's name keeps "Email …" and contains the visible text. */}
            <a
              href={`mailto:${contactEmail}`}
              aria-label={t("navigation.emailContact", {
                email: contactEmail,
                defaultValue: "Email {{email}}",
              })}
            >
              {/* F-13: if the address must wrap, it wraps after the "@",
                  never inside the domain. */}
              {contactEmail.split("@")[0]}@<wbr />
              {contactEmail.split("@").slice(1).join("@")}
            </a>
          </li>
          {channels.map((channel) => (
            <li key={channel.label}>
              <a href={channel.href} target="_blank" rel="noopener noreferrer">
                {channel.label} <Icon name="arrow-square-out" size="sm" />
                <span className="visually-hidden">
                  {t("navigation.opensNewTab", {
                    defaultValue: "(opens in a new tab)",
                  })}
                </span>
              </a>
            </li>
          ))}
        </FooterGroup>
        <FooterGroup
          title={t("navigation.policies", { defaultValue: "Policies" })}
        >
          <li>
            <Link to="/terms">
              {t("navigation.termsPolicies", {
                defaultValue: "Terms & policies",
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
        </FooterGroup>
        <FooterGroup title="PLAYORA">
          <li>
            <Link to="/sell">
              {t("navigation.sellAccount", {
                defaultValue: "Sell your account",
              })}
            </Link>
          </li>
          <li>
            <Link to="/account">
              {t("navigation.yourAccount", { defaultValue: "Your account" })}
            </Link>
          </li>
        </FooterGroup>
      </div>
      <div className="wrap site-footer-bar">
        {/* Official payment marks are not in the repository yet (§6.10):
            the providers are named in text until the assets are added. */}
        <ul
          className="footer-payments"
          aria-label={t("navigation.payments", { defaultValue: "Payments" })}
        >
          <li>NOWPayments</li>
          <li>USDT</li>
          <li>BNB Smart Chain</li>
        </ul>
        <p>
          {t("navigation.operator", {
            defaultValue: "Operated by the PLAYORA team.",
          })}
        </p>
        <LanguageSelector showLabel />
      </div>
    </footer>
  );
}
