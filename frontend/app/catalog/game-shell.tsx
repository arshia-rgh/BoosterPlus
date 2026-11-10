import CustomBoostAction from "./custom-boost-action";
import "./service-tiles.css";
import { ArtworkImage } from "../artwork/image";
import {
  createContext,
  useContext,
  useCallback,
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
import { selectedService } from "./public-discovery";
import { FavoriteButton } from "../orders/favorites";
import { useMotionPreference } from "../ui/motion";
import { defaultHeroLayout, type Release } from "./model";
import "./game-shell.css";
import "./artwork-framing.css";

const RetryFocus = createContext<() => void>(() => {});

export function GameShell({
  release,
  children,
}: {
  release: Release;
  children: ReactNode;
}) {
  const [failedSource, setFailedSource] = useState("");
  const source = release.configuration.asset;
  const hero = release.configuration.hero_layout ?? defaultHeroLayout;
  const hasArt = !!source && source !== failedSource;
  const artworkRef = useCallback(
    (image: HTMLImageElement | null) => {
      // A failed SSR image can finish before React attaches its error handler.
      if (image?.complete && image.naturalWidth === 0) setFailedSource(source);
    },
    [source],
  );
  const motion = useMotionPreference();
  const [query] = useSearchParams();
  const { pathname } = useLocation();
  const requested = query.get("path");
  const detail =
    /^\/games\/[^/]+\/(accounts|packages|services|shop|news)\/[^/]+\/?$/.test(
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
  const previousPath = useRef(focusPath);
  useEffect(() => {
    if (previousPath.current === focusPath) return;
    previousPath.current = focusPath;
    const content = localContent.current;
    if (!content) return;
    const focus = () => {
      const heading = content.querySelector<HTMLElement>(
        "h1:not([data-detail-loading]), h2",
      );
      if (!heading) return false;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({
        block: "nearest",
        behavior: motion === "system-full" ? "smooth" : "instant",
      });
      return true;
    };
    if (focus()) return;
    // Client-loaded items can resolve after navigation. Respect intervening keyboard or pointer focus.
    const observer = new MutationObserver(() => {
      if (focus()) observer.disconnect();
    });
    const cancel = () => {
      observer.disconnect();
    };
    document.addEventListener("focusin", cancel, { once: true });
    observer.observe(content, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-detail-loading"],
    });
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", cancel);
    };
  }, [focusPath, motion]);
  const path = pathname.includes("/services/")
    ? "custom"
    : pathname.includes("/packages/")
      ? "packages"
      : requested === "custom" || requested === "packages"
        ? requested
        : "all";
  const faq = release.configuration.faqs.length > 0 && (
    <section className="game-faq" aria-labelledby="game-faq-title">
      <h2 id="game-faq-title">Questions about {release.configuration.name}</h2>
      {release.configuration.faqs.map((faq, i) => (
        <details key={i}>
          <summary>{faq.question}</summary>
          <div className="game-faq-answer">
            <p>{faq.answer}</p>
          </div>
        </details>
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
  if (detail) {
    return (
      <main id="main" className="page catalog-page game-shell detail-shell">
        {release.paused && (
          <p className="status">Ordering is paused for this game.</p>
        )}
        {localPanel}
        {(path === "packages" || path === "custom") && faq}
      </main>
    );
  }
  return (
    <main
      id="main"
      className="page catalog-page game-shell"
      data-copy-side={hero.copy_side}
      data-art-desktop-x={hero.desktop_x}
      data-art-desktop-y={hero.desktop_y}
      data-art-mobile-x={hero.mobile_x}
      data-art-mobile-y={hero.mobile_y}
      data-motion={motion === "system-full" ? "full" : "reduced"}
    >
      {hasArt && (
        <div className="game-backdrop" aria-hidden="true">
          <ArtworkImage source={source} placement="background" alt="" />
          <div />
        </div>
      )}
      <header className={`game-stage ${hasArt ? "" : "game-stage-compact"}`}>
        {hasArt && (
          <ArtworkImage
            ref={artworkRef}
            className="game-stage-art"
            source={source}
            placement="hero"
            fetchPriority="high"
            alt={release.configuration.asset_alt}
            width="1440"
            height="720"
            onError={() => {
              setFailedSource(source);
            }}
          />
        )}
        <div className="game-stage-copy">
          <Link
            className="context-back"
            to={`/games${path === "all" ? "" : `?path=${path}`}`}
          >
            ← All games
          </Link>

          <p className="eyebrow">YOUR GAME. YOUR NEXT CHAPTER.</p>
          <h1>{release.configuration.name}</h1>
          <p>{release.configuration.description}</p>
          {release.paused && (
            <p className="status">Ordering is paused for this game.</p>
          )}
          <FavoriteButton
            key={release.slug}
            kind="game"
            slug={release.slug}
            gameLabel
          />
        </div>
      </header>
      <GameDiscovery
        release={release}
        refreshRelease={() => {
          void revalidator.revalidate();
        }}
        selected={selectedService(pathname, query)}
        action={<CustomBoostAction key={focusPath} release={release} />}
      >
        {localPanel}
        {faq}
      </GameDiscovery>
    </main>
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
        {missing ? "This option is unavailable" : "This section could not load"}
      </Title>
      <p>
        {missing
          ? "It may have been changed or removed. Your game's other published services are still available."
          : "Please try again. No order or payment has been created by opening this page."}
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
    <main id="main" className="page catalog-page">
      <meta name="robots" content="noindex,nofollow" />
      <title>
        {missing
          ? "Game unavailable | PLAYORA"
          : "Game temporarily unavailable | PLAYORA"}
      </title>
      <p className="eyebrow">PLAYORA games</p>
      <h1>{missing ? "Game unavailable" : "We couldn't load this game"}</h1>
      <p>
        {missing
          ? "This game may have been removed or is not published yet."
          : "Please try again shortly. Your existing orders remain available in My account."}
      </p>
      <Link className="button" to="/games">
        Choose another game
      </Link>
    </main>
  );
}
