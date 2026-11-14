import { isCustomBoostPath } from "./boost-urls";
import CustomBoostAction from "./custom-boost-action";
import "./service-tiles.css";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import {
  isRouteErrorResponse,
  Link,
  useLocation,
  useParams,
  useRouteError,
  useSearchParams,
  useRevalidator,
  useMatches,
} from "../portal-router";
import { GameDiscovery } from "./game-discovery";
import {
  capabilitiesFor,
  selectedService,
  type ServiceKind,
} from "./public-discovery";
import { builtInGame, cardArtwork } from "./artwork";
import { GameArtSources } from "./artwork-sources";
import { serviceHref } from "../experience/navigation";
import { Aperture } from "../ui/primitives/aperture";
import { Disclosure } from "../ui/primitives/disclosure";
import { FavoriteButton } from "../orders/favorites";
import { defaultHeroLayout, type Release } from "./model";
import "./game-shell.css";
import { Stage } from "../scenes/stage";
import { hasPoster, previewPosters, ScenePoster } from "../scenes/poster";
import {
  ServiceViewContext,
  usePortalModel,
  useServiceView,
} from "../scenes/models";
import "./artwork-framing.css";

const RetryFocus = createContext<() => void>(() => {});

export function GameShell({
  release,
  children,
}: {
  release: Release;
  children: ReactNode;
}) {
  const source = release.configuration.asset;
  const hero = release.configuration.hero_layout ?? defaultHeroLayout;
  // The aperture shows the PLAYORA O when the art fails (§5.5).
  const hasArt = !!source;
  const [query] = useSearchParams();
  const { pathname } = useLocation();
  const requested = query.get("path");
  const detail =
    /^\/games\/[^/]+\/(accounts|packages|services|boosting|shop|news)\/[^/]+\/?$/.test(
      pathname,
    );
  const localContent = useRef<HTMLDivElement>(null);
  const focusPath =
    pathname +
    ":" +
    (query.get("service") ?? "") +
    ":" +
    (query.get("path") ?? "");
  const revalidator = useRevalidator();
  const matches = useMatches();
  const retryFocus = useRef<{ path: string; matches: typeof matches } | null>(
    null,
  );
  const [retryGeneration, setRetryGeneration] = useState(0);
  const focusedGeneration = useRef(0);
  useEffect(() => {
    if (retryFocus.current?.path !== focusPath) {
      retryFocus.current = null;
      return;
    }
    if (revalidator.state !== "idle" || retryFocus.current.matches === matches)
      return;
    retryFocus.current = null;
    // The pinned router can retain its old error when loading/idle are batched.
    // Remount only this failed section after new route data has committed.
    setRetryGeneration((value) => value + 1);
  }, [focusPath, matches, revalidator.state]);
  useEffect(() => {
    if (retryGeneration === focusedGeneration.current) return;
    focusedGeneration.current = retryGeneration;
    const content = localContent.current;
    if (!content) return;
    const focus = () => {
      const heading = content.querySelector<HTMLElement>("h1, h2");
      if (!heading) return false;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      return true;
    };
    if (focus()) return;
    const observer = new MutationObserver(() => {
      if (focus()) observer.disconnect();
    });
    observer.observe(content, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
    };
  }, [focusPath, retryGeneration]);
  // Moving between game pages focuses the new page's h1 through the shared
  // RouteFocus in the root layout (DESIGN §7.4); no second focus manager.
  const path = isCustomBoostPath(pathname)
    ? "custom"
    : pathname.includes("/packages/")
      ? "packages"
      : requested === "custom" || requested === "packages"
        ? requested
        : "all";
  // The hub alone carries the game header; every sub-page gets the game bar
  // (DESIGN §7.3, 03 §2.3), so the hero never repeats.
  const selected = selectedService(pathname, query);
  const hub = /^\/games\/[^/]+\/?$/.test(pathname) && !selected;
  // Hub portal stage (threejs-experience-spec §7): the header aperture is
  // its poster; ServiceCards drive the portal view on hover or focus.
  const hubPoster = source ? `hub-${builtInGame(source)?.id ?? ""}` : "";
  // Scene posters are preview-only: normal builds keep the aperture.
  const hubScenePoster = previewPosters && hasPoster(hubPoster);
  const { view, bind } = useServiceView();
  const portal = usePortalModel({
    surface: `hub:${release.slug}`,
    game: source ? (builtInGame(source)?.id ?? null) : null,
    services: capabilitiesFor(release)
      .filter((item) => item.state === "active")
      .map((item) => item.service),
    view,
    focus: [hero.desktop_x / 100, hero.desktop_y / 100],
  });
  const faq = release.configuration.faqs.length > 0 && (
    <section className="game-faq" aria-labelledby="game-faq-title">
      <h2 id="game-faq-title">Questions about {release.configuration.name}</h2>
      {release.configuration.faqs.map((faq, i) => (
        <Disclosure key={i} summary={faq.question} headingLevel={3}>
          <p>{faq.answer}</p>
        </Disclosure>
      ))}
    </section>
  );
  const localPanel = (
    <div
      key={retryGeneration}
      ref={localContent}
      className="game-local-content"
    >
      <RetryFocus
        value={() => {
          retryFocus.current = { path: focusPath, matches };
        }}
      >
        {children}
      </RetryFocus>
    </div>
  );
  const paused = release.paused && (
    <p className="game-paused" role="status">
      Ordering is paused for this game.
    </p>
  );
  if (detail) {
    // The game bar sits between the header and main (DESIGN §7.1). Same tree
    // shape as the list branch below (Provider → GameBar, main), so opening
    // an item keeps the shell and the bar mounted instead of rebuilding them.
    return (
      <ServiceViewContext.Provider value={null}>
        <GameBar release={release} />
        <main
          id="main"
          className="game-shell detail-shell"
          data-register="world"
        >
          <div className="wrap">
            {paused}
            {localPanel}
            {(path === "packages" || path === "custom") && faq}
          </div>
        </main>
      </ServiceViewContext.Provider>
    );
  }
  return (
    <ServiceViewContext.Provider value={hub ? bind : null}>
      {!hub && <GameBar release={release} />}
      <main
        id="main"
        className="game-shell"
        data-register="world"
        data-hub={hub || undefined}
      >
        {hub && (
          <header className="wrap game-hub-header">
            <div className="game-hub-text">
              <h1 className="display">{release.configuration.name}</h1>
              {firstSentence(release.configuration.description) && (
                <p className="game-hub-lead">
                  {firstSentence(release.configuration.description)}
                </p>
              )}
              {paused}
              <FavoriteButton
                key={release.slug}
                kind="game"
                slug={release.slug}
                gameLabel
              />
            </div>
            {hasArt && (
              <Stage
                // A new game is a new scene: plates and entrance follow it.
                key={release.slug}
                kind="hub"
                minWidth={768}
                transitionName={
                  hubScenePoster ? `game-${release.slug}` : undefined
                }
                className="game-hub-stage"
                model={portal.model}
                onStatus={portal.onStatus}
                poster={
                  hubScenePoster ? (
                    // The game's published phone framing positions its key
                    // art in the tall phone stage, as the aperture did.
                    <div
                      className="game-hub-poster"
                      data-art-mobile-x={hero.mobile_x}
                      data-art-mobile-y={hero.mobile_y}
                    >
                      <ScenePoster
                        name={hubPoster}
                        // Phones keep the game's own key art: the wide 3D
                        // still would be upscaled and cropped there.
                        phone={
                          <GameArtSources source={source} variant="phone" />
                        }
                        sizes="(min-width: 1024px) 58vw, 100vw"
                        priority
                      />
                    </div>
                  ) : (
                    <Aperture
                      className="game-hub-art"
                      size="hero"
                      src={source}
                      sources={
                        builtInGame(source) ? (
                          <GameArtSources source={source} variant="hero" />
                        ) : undefined
                      }
                      alt=""
                      width={1536}
                      height={864}
                      priority
                      framing={hero}
                      transitionName={`game-${release.slug}`}
                    />
                  )
                }
              />
            )}
          </header>
        )}
        <div className="wrap">
          {!hub && (
            <h1 className="game-section-title">
              {sectionTitle(release.configuration.name, pathname, selected)}
            </h1>
          )}
          <GameDiscovery
            release={release}
            refreshRelease={() => {
              void revalidator.revalidate();
            }}
            selected={selected}
            action={<CustomBoostAction key={focusPath} release={release} />}
            after={faq}
          >
            {!hub && paused}
            {localPanel}
          </GameDiscovery>
        </div>
      </main>
    </ServiceViewContext.Provider>
  );
}

/** The hub shows the description's first sentence whole, never cut off. */
function firstSentence(text: string) {
  const match = /^.*?[.!?](?=\s|$)/s.exec(text.trim());
  return (match ? match[0] : text).trim();
}

/** The h1 of a game list sub-page (one h1 per page, DESIGN §2.3). */
function sectionTitle(
  game: string,
  pathname: string,
  selected: ServiceKind | null,
) {
  const section = pathname.split("/")[3] ?? "";
  if (section === "reviews") return `${game} reviews`;
  if (selected === "boost") return `${game} boosting`;
  if (selected) return `${game} ${selected}`;
  return game;
}

const barServices: { kind: ServiceKind; label: string }[] = [
  { kind: "boost", label: "Boosting" },
  { kind: "shop", label: "Shop" },
  { kind: "accounts", label: "Accounts" },
  { kind: "news", label: "News" },
];

/**
 * Game bar (DESIGN §7.3): sticky under the header on game sub-pages. Off
 * services are absent; paused ones show disabled with their reason.
 */
export function GameBar({ release }: { release: Release }) {
  const { pathname, search } = useLocation();
  const capabilities = capabilitiesFor(release);
  const slug = release.slug;
  const current = (kind: ServiceKind | "reviews") =>
    kind === "boost"
      ? /\/(services|packages|boosting)(\/|$)/.test(pathname) ||
        new URLSearchParams(search).get("service") === "boost"
      : pathname.startsWith(`/games/${slug}/${kind}`);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    bar.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname, search]);
  return (
    <nav
      ref={bar}
      className="game-bar"
      aria-label={`${release.configuration.name} sections`}
    >
      <div className="wrap game-bar-inner">
        <Link className="game-bar-game" to={`/games/${slug}`}>
          {release.configuration.asset ? (
            <Aperture
              size="thumb"
              className="game-bar-thumb"
              src={cardArtwork(release.configuration.asset)}
              width={32}
              height={32}
              framing={release.configuration.hero_layout ?? defaultHeroLayout}
            />
          ) : null}
          <span>{release.configuration.name}</span>
        </Link>
        <ul className="game-bar-links">
          {barServices.map(({ kind, label }) => {
            const policy = capabilities.find((item) => item.service === kind);
            if (!policy || policy.state === "off") return null;
            return (
              <li key={kind}>
                {policy.state === "active" ? (
                  <Link
                    className="game-bar-link"
                    to={serviceHref(slug, kind)}
                    aria-current={current(kind) ? "page" : undefined}
                  >
                    {label}
                  </Link>
                ) : (
                  <span className="game-bar-link" aria-disabled="true">
                    {label} · paused
                    <span className="visually-hidden">
                      : {policy.reason || `${label} isn't available right now`}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
          <li>
            <Link
              className="game-bar-link"
              to={`/games/${slug}/reviews`}
              aria-current={current("reviews") ? "page" : undefined}
            >
              Reviews
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}

export function GameContentError() {
  const error = useRouteError();
  const { slug, pack, service, id } = useParams();
  const Title = pack || service || id ? "h1" : "h2";
  const retry = useRevalidator();
  const requestFocus = useContext(RetryFocus);
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section
      className="game-content-error"
      aria-labelledby="game-content-error-title"
    >
      <meta name="robots" content="noindex,nofollow" />
      <Title id="game-content-error-title">
        {missing ? "This option is unavailable" : "This section didn’t load"}
      </Title>
      <p>
        {missing
          ? "It may have changed or been removed. This game’s other services are still available."
          : "Try again. Opening this page did not create an order or payment."}
      </p>
      {!missing && (
        <button
          className="button"
          type="button"
          disabled={retry.state === "loading"}
          onClick={() => {
            requestFocus();
            void retry.revalidate();
          }}
        >
          {retry.state === "loading"
            ? "Loading section…"
            : "Retry this section"}
        </button>
      )}
      <Link
        preventScrollReset
        className="button"
        to={`/games/${encodeURIComponent(slug ?? "")}`}
      >
        Back to game services
      </Link>
    </section>
  );
}

export function GameUnavailable() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main
      id="main"
      className="game-shell game-unavailable wrap"
      data-register="world"
    >
      <meta name="robots" content="noindex,nofollow" />
      <title>
        {missing
          ? "Game unavailable — PLAYORA"
          : "Game temporarily unavailable — PLAYORA"}
      </title>
      <h1>{missing ? "Game unavailable" : "We couldn't load this game"}</h1>
      <p>
        {missing
          ? "This game may have been removed or is not published yet."
          : "Try again shortly. Your existing orders are still in My account."}
      </p>
      <Link className="btn" data-variant="primary" to="/games">
        Choose another game
      </Link>
    </main>
  );
}
