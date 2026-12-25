import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { Trans } from "react-i18next";
import { Link, useLocation, useNavigation } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { gameState, type Game } from "../catalog/game-state";
import { gameThumbnail } from "../catalog/game-thumbnail";
import { serviceHref } from "../experience/navigation";
import { Note } from "../ui/note";
import { onSceneState, readPreference } from "../scenes/gate";
import { bannerSources, picturesFor } from "./pictures";
import { serviceState } from "./home-games";

/** The rail item's destination: the lead game is the plain locale root. */
export const keyHref = (game: Game, lead: Game | undefined) =>
  game.slug === lead?.slug ? "/" : `/?game=${encodeURIComponent(game.slug)}`;

/**
 * The game a rail press is loading, from the pending navigation, so the
 * item shows as selected at once (card #456). Null when nothing is pending.
 */
export function usePendingGame(lead: Game | undefined) {
  const navigation = useNavigation();
  const location = useLocation();
  const next = navigation.location;
  if (!next || next.pathname !== location.pathname) return null;
  return new URLSearchParams(next.search).get("game") ?? lead?.slug ?? null;
}

/** "Animated scenes: Off" (cards #524, #605): read after hydration, and live. */
const scenesOff = () => readPreference() === "off";
/** Phones load a slice of the hero picture, 720 px wide: at most 658 of its
 * pixels show up to this width (#1118). */
const PHONE = "(max-width: 480px)";

/** The canvas's short name for a game ("MLBB"), else its name. */
export const shortName = (game: Game) =>
  picturesFor(game.slug)?.short ?? game.name;

/**
 * The home hero (card #559, DESIGN §7.4, §10.3): the game rail beside the
 * selected game's portal. Rail items are ordinary links to `?game=`; the
 * portal shows the game's banner with its slow drift and float, a Pause, the
 * game's state, the display line, and its actions or a notice. Motion stops
 * for reduced motion, the account's Reduce motion and "Animated scenes: Off".
 */
export function HomeHero({
  games,
  game,
  climbPath,
}: {
  games: readonly Game[];
  game: Game;
  /** The configurator the climb band hands off to, while boosting is active. */
  climbPath: string | undefined;
}) {
  const { t, i18n } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const [lead] = games;
  const pending = usePendingGame(lead);
  const current = pending ?? game.slug;
  const still = useSyncExternalStore(onSceneState, scenesOff, () => false);
  const [paused, setPaused] = useState(false);
  const rail = useRef<HTMLUListElement>(null);
  // The selected item in view on load when the rail scrolls: across below
  // 1024, down from 1024 (#692). Only the list scrolls, never the page.
  useEffect(() => {
    const row = rail.current;
    const item = row?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!row || !item) return;
    const box = item.getBoundingClientRect();
    const frame = row.getBoundingClientRect();
    if (row.scrollWidth > row.clientWidth)
      row.scrollLeft +=
        box.left + box.width / 2 - (frame.left + frame.width / 2);
    if (row.scrollHeight > row.clientHeight) {
      // Centre it in the area clear of the scroll padding (the end padding
      // clears the fade), so the list opens on a whole row, not a slice.
      const style = getComputedStyle(row);
      const start = parseFloat(style.scrollPaddingBlockStart) || 0;
      const end = parseFloat(style.scrollPaddingBlockEnd) || 0;
      const at = (rect: DOMRect) => rect.top - frame.top + row.scrollTop;
      const middle = start + (frame.height - start - end) / 2;
      const centred = at(box) + box.height / 2 - middle;
      const last = row.scrollHeight - row.clientHeight;
      // A whole-row start that keeps it clear of both edges, nearest the
      // centre; only the last games, which no such start shows, use the end.
      const whole = [...row.children]
        .map((child) => at(child.getBoundingClientRect()) - start)
        .filter(
          (top) =>
            top <= last &&
            at(box) - top >= start &&
            at(box) + box.height - top <= frame.height - end,
        )
        .sort((a, b) => Math.abs(a - centred) - Math.abs(b - centred));
      row.scrollTop = whole[0] ?? last;
    }
  }, []);
  const stateWord = (item: Game) => {
    const state = gameState(item);
    return state === "paused"
      ? catalogT("gameState.paused", { defaultValue: "Paused" })
      : state === "notOpen"
        ? catalogT("gameState.notOpenYet", { defaultValue: "Not open yet" })
        : t("hero.openNow", { defaultValue: "Open now" });
  };
  // After a switch (never on first render), say which game is shown (#373).
  const [seen, setSeen] = useState({ slug: game.slug, moved: false });
  if (seen.slug !== game.slug) setSeen({ slug: game.slug, moved: true });
  const state = gameState(game);
  const closed = state === "paused" || state === "notOpen";
  const openGame = games.find(
    (item) =>
      item.slug !== game.slug &&
      gameState(item) !== "paused" &&
      gameState(item) !== "notOpen",
  );
  const actions = closed
    ? []
    : [
        serviceState(game, "boost") === "active" && {
          label: t("hero.buildClimb", { defaultValue: "Build a climb" }),
          to: climbPath ?? serviceHref(game.slug, "boost"),
        },
        serviceState(game, "shop") === "active" && {
          label: t("hero.openShop", { defaultValue: "Open the shop" }),
          to: serviceHref(game.slug, "shop"),
        },
        serviceState(game, "accounts") === "active" && {
          label: t("hero.browseAccounts", { defaultValue: "Browse accounts" }),
          to: serviceHref(game.slug, "accounts"),
        },
      ]
        .filter((item) => !!item)
        .slice(0, 2);
  return (
    <section
      className="home-hero"
      data-game={game.slug}
      data-paused={paused || undefined}
      data-still={still || undefined}
      aria-busy={current !== game.slug || undefined}
      aria-labelledby="home-title"
    >
      <div className="wrap home-hero-wrap">
        <p className="visually-hidden" role="status">
          {seen.moved &&
            t("hero.announce", {
              defaultValue: "{{game}}: {{state}}",
              game: game.name,
              state: stateWord(game),
            })}
        </p>
        <div className="home-rail">
          <span className="home-subtle home-rail-label">
            {t("hero.games", { defaultValue: "Games" })}
          </span>
          {/* Its own name: the footer's "Games" column is a landmark too. */}
          <nav
            aria-label={t("hero.chooseGame", { defaultValue: "Choose a game" })}
          >
            <ul ref={rail}>
              {games.map((item, index) => {
                const thumb = gameThumbnail(item.slug, item.art_approved);
                const open =
                  gameState(item) !== "paused" && gameState(item) !== "notOpen";
                return (
                  <li key={item.slug}>
                    <Link
                      className="home-rail-item"
                      to={keyHref(item, lead)}
                      replace
                      preventScrollReset
                      prefetch="intent"
                      data-game={item.slug}
                      data-open={open || undefined}
                      aria-current={item.slug === current ? "true" : undefined}
                    >
                      <span className="home-rail-thumb" aria-hidden="true">
                        {thumb && (
                          <picture>
                            <source type="image/avif" srcSet={thumb.avif} />
                            <img
                              // A phone shows two; the others wait until the
                              // hero picture is on its way (#1118).
                              loading={index > 1 ? "lazy" : undefined}
                              src={thumb.src}
                              srcSet={thumb.webp}
                              alt=""
                              width={64}
                              height={40}
                              decoding="async"
                            />
                          </picture>
                        )}
                      </span>
                      <span className="home-rail-text">
                        <bdi className="home-rail-name">{item.name}</bdi>
                        <span className="home-rail-state">
                          {stateWord(item)}
                        </span>
                      </span>
                      <span className="home-rail-mark" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
        <HeroPortal
          game={game}
          closed={closed}
          paused={paused}
          still={still}
          togglePause={() => {
            setPaused(!paused);
          }}
        >
          <p className="home-hero-state">
            <span className="home-game-square" aria-hidden="true" />
            {stateWord(game)}
          </p>
          <h1 id="home-title" className="home-display">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="hero.title"
              defaults="Boosts, in‑game items and accounts for <game>{{game}}</game>."
              values={{ game: shortName(game) }}
              components={{
                // A full name, unlike a short one, may be wider than a phone.
                game: (
                  <bdi
                    className={
                      picturesFor(game.slug) ? "home-nowrap" : undefined
                    }
                  />
                ),
              }}
            />
          </h1>
          <p className="home-lead">
            {t("hero.lead", {
              defaultValue:
                "Choose a rank, a pack or a ready account. Pay from your PLAYORA wallet and follow every step in your order chat.",
            })}
          </p>
          {actions.length ? (
            <p className="home-actions">
              {actions.map((action, index) => (
                <Link
                  key={action.to}
                  className="btn"
                  data-variant={index ? "secondary" : "primary"}
                  data-size="lg"
                  to={action.to}
                >
                  {action.label}
                </Link>
              ))}
            </p>
          ) : (
            <Note tone="info">
              {state === "paused"
                ? t("hero.paused", {
                    defaultValue: "{{game}} is paused for now.",
                    game: game.name,
                  })
                : t("hero.notOpen", {
                    defaultValue: "{{game}} is not open yet.",
                    game: game.name,
                  })}
              {openGame &&
                ` ${t("hero.otherOpen", {
                  defaultValue: "{{game}} is open now.",
                  game: openGame.name,
                })}`}
            </Note>
          )}
        </HeroPortal>
      </div>
    </section>
  );
}

/**
 * The portal (§10.3): the banner drifts between scale 1.04 and a small
 * offset over 24 s; the portal bobs and, under a mouse, leans at most
 * 5° / 4° with a moving light (CSSOM properties, never inline styles in the
 * server HTML). A game switch cross-fades the art over 450 ms.
 */
function HeroPortal({
  game,
  closed,
  paused,
  still,
  togglePause,
  children,
}: {
  game: Game;
  closed: boolean;
  paused: boolean;
  still: boolean;
  togglePause: () => void;
  children: React.ReactNode;
}) {
  const { t, i18n } = useI18n("home");
  const art = bannerSources(game.slug, game.art_approved);
  // The art shown before a switch stays under the new one while it fades in.
  const [shown, setShown] = useState({
    slug: game.slug,
    approved: game.art_approved,
    before: undefined as
      { slug: string; approved: boolean | undefined } | undefined,
  });
  if (shown.slug !== game.slug)
    setShown({
      slug: game.slug,
      approved: game.art_approved,
      before: { slug: shown.slug, approved: shown.approved },
    });
  const { before } = shown;
  const settle = () => {
    setShown((now) => ({ ...now, before: undefined }));
  };
  if (art)
    // The hero picture is the page's largest paint: fetched first.
    for (const [href, media] of [
      [art.phone.avif, PHONE],
      [art.avif, `not all and ${PHONE}`],
    ] as const)
      preload(href, {
        as: "image",
        type: "image/avif",
        fetchPriority: "high",
        media,
      });
  return (
    // The Pause control sits on the still stage, not on the floating portal,
    // so it never moves under the pointer.
    <div className="home-stage">
      <button
        type="button"
        className="btn home-pause"
        data-variant="secondary"
        data-size="sm"
        // First in the DOM: the tab order matches where it is drawn.
        // "Animated scenes: Off": hidden, but its place is kept.
        data-still={still || undefined}
        onClick={togglePause}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
          {paused ? (
            <path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z" />
          ) : (
            <>
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </>
          )}
        </svg>
        {paused ? (
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="hero.play"
            defaults="Play <hidden>background motion</hidden>"
            components={{ hidden: <span className="visually-hidden" /> }}
          />
        ) : (
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="hero.pause"
            defaults="Pause <hidden>background motion</hidden>"
            components={{ hidden: <span className="visually-hidden" /> }}
          />
        )}
      </button>
      <div
        className="home-portal"
        data-closed={closed || undefined}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const box = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - box.left) / box.width;
          const y = (event.clientY - box.top) / box.height;
          const style = event.currentTarget.style;
          style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
          style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
          style.setProperty("--ry", `${((x - 0.5) * 10).toFixed(2)}deg`);
          style.setProperty("--rx", `${((0.5 - y) * 8).toFixed(2)}deg`);
        }}
        onPointerLeave={(event) => {
          for (const name of ["--mx", "--my", "--rx", "--ry"])
            event.currentTarget.style.removeProperty(name);
        }}
      >
        {/* One keyed list: the shown art keeps its element (and its drift)
            when the next game's art is laid over it. */}
        {[
          before && before.slug !== game.slug && (
            <PortalArt
              key={before.slug}
              slug={before.slug}
              approved={before.approved}
              // With no new art to fade in over it, the old art fades out
              // over the game's glow.
              leaving={!art}
              onDone={settle}
            />
          ),
          art && (
            <PortalArt
              key={game.slug}
              slug={game.slug}
              approved={game.art_approved}
              name={game.name}
              entering={!!before}
              // Once the new art has faded in, the old one goes.
              onDone={settle}
            />
          ),
        ]}
        <span className="home-shade-start" aria-hidden="true" />
        <span className="home-shade" aria-hidden="true" />
        <div className="home-portal-copy">{children}</div>
      </div>
    </div>
  );
}

function PortalArt({
  slug,
  approved,
  name,
  entering = false,
  leaving = false,
  onDone,
}: {
  slug: string;
  approved: boolean | undefined;
  /** The current game's name; the picture under it is decorative. */
  name?: string;
  entering?: boolean;
  leaving?: boolean;
  onDone?: () => void;
}) {
  const { t } = useI18n("home");
  const art = bannerSources(slug, approved);
  if (!art) return null;
  return (
    // The fade runs on the picture, the drift on the image: neither replaces
    // the other's transform.
    <picture
      className="home-portal-layer"
      data-enter={entering || undefined}
      data-leave={leaving || undefined}
      onAnimationEnd={(event) => {
        if ((entering || leaving) && event.target === event.currentTarget)
          onDone?.();
      }}
    >
      <source media={PHONE} type="image/avif" srcSet={art.phone.avif} />
      <source media={PHONE} srcSet={art.phone.webp} />
      <source type="image/avif" srcSet={art.avif} />
      <img
        className="home-portal-art"
        data-picture={slug}
        src={art.src}
        alt={
          name
            ? t("hero.artwork", {
                defaultValue: "{{game}} artwork",
                game: name,
              })
            : ""
        }
        width={1920}
        height={823}
        fetchPriority={name ? "high" : undefined}
        decoding={name ? "sync" : "async"}
      />
    </picture>
  );
}
