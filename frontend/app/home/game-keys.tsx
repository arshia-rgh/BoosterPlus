import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigation } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { activeServices, gameState, type Game } from "../catalog/game-state";
import { serviceState } from "./home-games";
import { preloadModule, preloadTool } from "./slot";

// #373: open and paused games always; not-open ones up to about 8 keys.
const keyCap = 8;

/** The key's destination: the lead game is the plain locale root. */
export const keyHref = (game: Game, lead: Game | undefined) =>
  game.slug === lead?.slug ? "/" : `/?game=${encodeURIComponent(game.slug)}`;

/**
 * The game a key press is loading, from the pending navigation, so the key
 * shows as selected at once (card #456). Null when nothing is pending.
 */
export function usePendingGame(lead: Game | undefined) {
  const navigation = useNavigation();
  const location = useLocation();
  const next = navigation.location;
  if (!next || next.pathname !== location.pathname) return null;
  return new URLSearchParams(next.search).get("game") ?? lead?.slug ?? null;
}

/**
 * The homepage game switcher (#373 key row, card #456): a labelled nav of
 * ordinary links to `?game=` on the locale root, server-rendered. A press
 * replaces the entry without scrolling, re-runs the home loader and keeps
 * focus on the key (RouteFocus keeps it when only the search changes). Each
 * key names its game and says its state in words. Not sticky, no roving
 * tabindex, no arrow keys. RTL starts at the right (the page's direction).
 */
export function GameKeys({
  games,
  selected,
}: {
  games: readonly Game[];
  selected: string;
}) {
  const { t, locale } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const [lead] = games;
  const current = usePendingGame(lead) ?? selected;
  const list = useRef<HTMLUListElement>(null);
  const always = games.filter(
    (game) => gameState(game) !== "notOpen" || game.slug === selected,
  );
  const extra = games
    .filter((game) => !always.includes(game))
    .slice(0, Math.max(0, keyCap - always.length));
  const shown = games.filter(
    (game) => always.includes(game) || extra.includes(game),
  );
  const labels = {
    boost: t("page.serviceLabels.boost", { defaultValue: "Boosting" }),
    shop: t("page.serviceLabels.shop", { defaultValue: "Shop" }),
    accounts: t("page.serviceLabels.accounts", { defaultValue: "Accounts" }),
  };
  const services = new Intl.ListFormat(locale, { type: "conjunction" });
  const line = (game: Game) => {
    const state = gameState(game);
    if (state === "paused")
      return (
        <>
          <span className="home-state-dot" aria-hidden="true" />
          {catalogT("gameState.paused", { defaultValue: "Paused" })}
        </>
      );
    if (state === "notOpen")
      return catalogT("gameState.notOpenYet", { defaultValue: "Not open yet" });
    return services.format(
      activeServices(game).flatMap((service) =>
        // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
        service === "news" ? [] : [labels[service]],
      ),
    );
  };
  // At 390 the row scrolls: the selected key is centred, so a cut-off
  // neighbour shows on each side that has more keys (the lead game stays at
  // the start). Rect deltas work in both directions.
  useEffect(() => {
    const key = list.current?.querySelector<HTMLElement>(
      '[aria-current="true"]',
    );
    const row = list.current;
    if (!key || !row || row.scrollWidth <= row.clientWidth) return;
    const keyBox = key.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    row.scrollLeft +=
      keyBox.left + keyBox.width / 2 - (rowBox.left + rowBox.width / 2);
    // Only on the first render: a key press keeps the visitor's scroll.
  }, []);
  if (games.length < 2) return null;
  return (
    <nav
      className="wrap home-keys"
      aria-label={t("switcher.label", { defaultValue: "Games on PLAYORA" })}
    >
      <ul
        ref={list}
        // A key reached by keyboard is centred: the browser's own focus scroll
        // can stop with part of it (and its ring) under the row's edge. Never
        // on a mouse press: the key would move before the click lands.
        onFocus={(event) => {
          if (event.target.matches(":focus-visible"))
            event.target.scrollIntoView({ inline: "center", block: "nearest" });
        }}
      >
        {shown.map((game) => (
          <li key={game.slug}>
            <Link
              to={keyHref(game, lead)}
              replace
              preventScrollReset
              aria-current={game.slug === current ? "true" : undefined}
              data-state={gameState(game)}
              onClick={() => {
                void preloadTool(game.slug);
                // The shared greyed frame, before the new stage renders.
                if (serviceState(game, "boost") !== "active")
                  void preloadModule("frame");
              }}
            >
              <bdi className="home-key-name">{game.name}</bdi>
              <span className="home-key-state">{line(game)}</span>
            </Link>
          </li>
        ))}
        {shown.length < games.length && (
          <li>
            <Link to="/games" className="home-key-all">
              {t("page.allGames", { defaultValue: "All games" })}
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
