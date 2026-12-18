import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useImageFailureRef } from "../ui/image-failure";
import { FavoriteButton } from "../orders/favorites";
import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import { serviceHref } from "../experience/navigation";
import { activeServices, gameState, type GameState } from "./game-state";
import { capabilitiesFor, serviceLabel } from "./public-discovery";
import { bandPicture, type Sources } from "./page-pictures";
import type { Release } from "./model";
import "../ui/primitives/tabs.css";
import "../ui/primitives/segmented-control.css";
import "./game-band.css";

/** The game's state as the canvas pill words it (§3.5: jade when open). */
export function StatePill({ state }: { state: GameState }) {
  const { t } = useI18n("catalog");
  const open = state === "several" || state === "one";
  return (
    <span className="game-pill" data-tone={open ? "act" : state}>
      {open
        ? t("band.openNow", { defaultValue: "Open now" })
        : state === "paused"
          ? t("band.paused", { defaultValue: "Paused" })
          : t("band.notOpenYet", { defaultValue: "Not open yet" })}
    </span>
  );
}

/** A canvas picture: AVIF and WebP width sets, decorative (alt=""). */
export function BoardPicture({
  sources,
  sizes,
  width,
  height,
  priority,
  eager,
  className,
}: {
  sources: Sources;
  sizes: string;
  width: number;
  height: number;
  /** The page's LCP image: eager and high priority. */
  priority?: boolean;
  /** Above the fold but not the LCP image: eager, normal priority. */
  eager?: boolean;
  className?: string;
}) {
  // R-030: a file that failed, even before hydration, leaves its slot empty
  // (the plate, §5.5) instead of the browser's broken-image glyph.
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => {
    setFailed(true);
  }, []);
  const settled = useImageFailureRef(fail);
  if (failed) return null;
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={sources.avif} sizes={sizes} />
      <source type="image/webp" srcSet={sources.webp} sizes={sizes} />
      <img
        src={sources.src}
        alt=""
        width={width}
        height={height}
        decoding="async"
        loading={priority || eager ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        ref={settled}
        onError={fail}
      />
    </picture>
  );
}

export type Section =
  "hub" | "boost" | "shop" | "accounts" | "news" | "reviews";

/**
 * The game band (card #560): the canvas header of the hub and of every game
 * section list. The game's picture under two shades, the crumbs, the game's
 * square and state, the h1, the lead and the section tabs. Detail pages
 * (a package, the configurator, an item) have none.
 */
export function GameBand({
  release,
  section,
  title,
  lead,
}: {
  release: Release;
  section: Section;
  title: string;
  lead?: ReactNode;
}) {
  const { t } = useI18n("catalog");
  const name = release.configuration.name;
  const capabilities = capabilitiesFor(release);
  const state = gameState({ paused: release.paused, capabilities });
  const picture = bandPicture(release.slug, release.art_approved);
  const hub = section === "hub";
  const tabsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    // Centre the current tab by scrolling the tabs' own scroller, and only
    // when they overflow. scrollIntoView would also move the browser's
    // sequential focus starting point, so the first Tab would skip the skip
    // link and the header (round 7, WCAG 2.4.1 and 2.4.3).
    const list = tabsRef.current;
    const item = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !item || list.scrollWidth <= list.clientWidth) return;
    const left =
      item.getBoundingClientRect().left -
      list.getBoundingClientRect().left +
      list.scrollLeft;
    list.scrollTo({ left: left - (list.clientWidth - item.offsetWidth) / 2 });
  }, [section]);
  useEffect(() => {
    // Fade the end only while the tabs scroll (#459): a short row would
    // otherwise have its own words faded.
    const list = tabsRef.current;
    if (!list) return;
    // > 1: a fractional width can round scrollWidth up by one pixel.
    const measure = () =>
      list.toggleAttribute(
        "data-overflow",
        list.scrollWidth - list.clientWidth > 1,
      );
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => {
      observer.disconnect();
    };
  }, []);
  const tabs: { key: Section; label: string; to: string }[] = [
    {
      key: "hub",
      label: t("band.overview", { defaultValue: "Overview" }),
      to: `/games/${release.slug}`,
    },
    ...activeServices({ capabilities }).map((kind) => ({
      key: kind,
      label:
        kind === "boost"
          ? t("band.boosting", { defaultValue: "Boosting" })
          : serviceLabel(kind, t),
      to: serviceHref(release.slug, kind),
    })),
    {
      key: "reviews",
      label: t("gameShell.reviews", { defaultValue: "Reviews" }),
      to: `/games/${release.slug}/reviews`,
    },
  ];
  // The crumb names the section even while it is paused and so not a tab
  // (#459 keeps only open services in the tabs).
  const current =
    tabs.find((tab) => tab.key === section) ??
    (section === "hub" || section === "reviews"
      ? undefined
      : {
          label:
            section === "boost"
              ? t("band.boosting", { defaultValue: "Boosting" })
              : serviceLabel(section, t),
        });
  return (
    <section
      className="game-band-hero"
      data-game={release.slug}
      data-hub={hub || undefined}
      aria-labelledby="game-band-title"
    >
      {picture && (
        <div className="game-band-art" aria-hidden="true">
          {/* The LCP image on the game list pages, except News, whose lead
              article image is its LCP (one high-priority image a page). */}
          <BoardPicture
            sources={picture}
            sizes="100vw"
            width={1920}
            height={960}
            priority={section !== "news"}
            eager
          />
          <span className="game-band-shade-start" />
          <span className="game-band-shade" />
        </div>
      )}
      <div className="wrap game-band-copy">
        <nav
          className="game-crumbs"
          aria-label={t("band.breadcrumb", { defaultValue: "Breadcrumb" })}
        >
          <Link to="/games">
            {t("public.games", { defaultValue: "Games" })}
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            to={`/games/${release.slug}`}
            aria-current={hub ? "page" : undefined}
          >
            {name}
          </Link>
          {!hub && current && (
            <>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{current.label}</span>
            </>
          )}
        </nav>
        <div className="game-band-state">
          <span className="game-square" aria-hidden="true" />
          <span className="game-band-name">{name}</span>
          <StatePill state={state} />
          {/* Saving a game is a function the canvas does not draw; kept. */}
          {hub && (
            <FavoriteButton
              key={release.slug}
              kind="game"
              slug={release.slug}
              gameLabel
              text
            />
          )}
        </div>
        <h1 id="game-band-title" className={hub ? "game-d1" : "game-h1"}>
          {title}
        </h1>
        {lead && (
          <p className="game-lead" dir="auto">
            {lead}
          </p>
        )}
        <nav
          ref={tabsRef}
          className="tabs-list game-band-tabs"
          aria-label={t("gameShell.sectionsFor", {
            defaultValue: "{{game}} sections",
            game: name,
          })}
        >
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              className="tab"
              to={tab.to}
              aria-current={tab.key === section ? "page" : undefined}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}

/**
 * The game's questions (canvas FAQ): the title column beside the list, each
 * question a button with a plus in a 32 px circle; one open at a time.
 * Staff write the questions in English (card #372).
 */
export function GameFaq({
  release,
  aside,
}: {
  release: Release;
  aside?: ReactNode;
}) {
  const { t } = useI18n("catalog");
  const [open, setOpen] = useState<number | null>(null);
  const faqs = release.configuration.faqs;
  if (!faqs.length) return null;
  return (
    <section className="wrap game-faq" aria-labelledby="game-faq-title">
      <div className="game-faq-head">
        <h2 id="game-faq-title" className="game-h2">
          {t("gameShell.questionsAbout", {
            defaultValue: "Questions about {{game}}",
            game: release.configuration.name,
          })}
        </h2>
        {aside}
      </div>
      <div className="game-faq-list">
        {faqs.map((faq, index) => {
          const expanded = open === index;
          const id = `game-faq-${String(index)}`;
          return (
            <div className="game-faq-item" key={id}>
              <h3>
                <button
                  type="button"
                  id={`${id}-trigger`}
                  className="game-faq-trigger"
                  aria-expanded={expanded}
                  aria-controls={id}
                  onClick={() => {
                    setOpen(expanded ? null : index);
                  }}
                >
                  <bdi dir="auto" lang="en">
                    {faq.question}
                  </bdi>
                  <span className="game-faq-mark" aria-hidden="true">
                    <Icon name={expanded ? "minus" : "plus"} />
                  </span>
                </button>
              </h3>
              <div
                id={id}
                role="region"
                aria-labelledby={`${id}-trigger`}
                hidden={!expanded}
              >
                <p dir="auto" lang="en">
                  {faq.answer}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The h1 of a game list page, as the canvas boards word it. */
export function bandTitle(t: TFunction, game: string, section: Section) {
  switch (section) {
    case "hub":
      return game;
    case "boost":
      return t("gameShell.sectionBoost", {
        defaultValue: "{{game}} boosting",
        game,
      });
    case "shop":
      return t("band.shop", { defaultValue: "Shop" });
    case "accounts":
      return t("band.accounts", { defaultValue: "Accounts" });
    case "news":
      return t("band.news", { defaultValue: "News & guides" });
    case "reviews":
      return t("gameShell.sectionReviews", {
        defaultValue: "{{game}} reviews",
        game,
      });
  }
}
