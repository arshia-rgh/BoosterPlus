import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import type { ResourceSeed } from "../orders/resource";
import type { DiscoveryView } from "./public-discovery";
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
import { activeServices, publicDescription } from "./game-state";
import { capabilitiesFor, selectedService } from "./public-discovery";
import { Note } from "../ui/note";
import { bandTitle, GameBand, GameFaq, type Section } from "./game-band";
import type { Release } from "./model";
import "./game-shell.css";
import { Button } from "../ui/primitives";

const RetryFocus = createContext<() => void>(() => {});

export function GameShell({
  release,
  children,
}: {
  release: Release;
  children: ReactNode;
}) {
  const { t } = useI18n("catalog");
  const [query] = useSearchParams();
  const { pathname } = useLocation();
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
  // The featured offers are read on the server (BT-06, round 7, CLS): by
  // the hub's loader on the hub, by the game layout's loader elsewhere.
  const seedOf = (id: string) => {
    const data = matches.find((match) => match.id === id)?.loaderData;
    return data &&
      typeof data === "object" &&
      "initialDiscovery" in data &&
      data.initialDiscovery
      ? (data.initialDiscovery as ResourceSeed<DiscoveryView> & { at: number })
      : undefined;
  };
  const discoverySeed = seedOf("routes/game") ?? seedOf("routes/game-shell");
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
  const selected = selectedService(pathname, query);
  const hub = /^\/games\/[^/]+\/?$/.test(pathname) && !selected;
  const section: Section = hub
    ? "hub"
    : pathname.split("/")[3] === "reviews"
      ? "reviews"
      : (selected ?? "hub");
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
    <div className="wrap game-paused-note">
      <Note
        tone="warning"
        title={t("band.pausedTitle", {
          defaultValue: "{{game}} is paused",
          game: release.configuration.name,
        })}
      >
        {t("band.pausedBody", {
          defaultValue:
            "Ordering is paused for this game. Your existing orders are still in My account.",
        })}
      </Note>
    </div>
  );
  if (detail) {
    // Detail pages (a package, the configurator, an item) have no band:
    // their own crumbs lead (canvas Package, Configurator).
    return (
      <main
        id="main"
        className="game-shell detail-shell"
        data-register="world"
        data-game={release.slug}
      >
        {paused}
        {localPanel}
      </main>
    );
  }
  const lead =
    section === "hub"
      ? hubLead(release, t)
      : section === "shop"
        ? t("band.shopLead", {
            defaultValue:
              "Top-ups and items, delivered to the game ID you give.",
          })
        : section === "accounts"
          ? t("band.accountsLead", {
              defaultValue:
                "Accounts for sale, checked by our team before they are listed.",
            })
          : undefined;
  return (
    <main
      id="main"
      className="game-shell"
      data-register="world"
      data-game={release.slug}
    >
      <GameBand
        release={release}
        section={section}
        title={bandTitle(t, release.configuration.name, section)}
        lead={lead}
      />
      {section === "hub" || section === "boost" ? (
        // The hub and boosting lists are the canvas pages themselves; the
        // hub places its own paused note between its offers and the FAQ.
        <>
          {section === "boost" && paused}
          {localPanel}
          <GameFaq release={release} />
        </>
      ) : (
        <>
          {paused}
          <div className="wrap">
            {/* The News page draws its own highlights (card #563). */}
            {section === "news" ? (
              localPanel
            ) : (
              <GameDiscovery
                release={release}
                refreshRelease={() => {
                  void revalidator.revalidate();
                }}
                selected={selected}
                discoverySeed={discoverySeed}
              >
                {localPanel}
              </GameDiscovery>
            )}
          </div>
          {/* The canvas Shop board ends with the game's FAQ (card #561). */}
          {section === "shop" && <GameFaq release={release} />}
        </>
      )}
    </main>
  );
}

/** The hub's lead: the canvas line while all three sales are open (it names
 * them), else the description's first sentence, whole (card #370: never a
 * not-open game's description). */
function hubLead(release: Release, t: TFunction) {
  const active = activeServices({ capabilities: capabilitiesFor(release) });
  if (
    !release.paused &&
    (["boost", "shop", "accounts"] as const).every((kind) =>
      active.includes(kind),
    )
  )
    return t("band.hubLead", {
      defaultValue:
        "Boosts, in-game items and accounts. Paid from your PLAYORA wallet.",
    });
  const text = publicDescription(release).trim();
  const match = /^.*?[.!?](?=\s|$)/s.exec(text);
  const lead = (match ? match[0] : text).trim();
  // Staff write the description in English (B2).
  return lead ? <span lang="en">{lead}</span> : undefined;
}

export function GameContentError() {
  const { t } = useI18n("catalog");
  const error = useRouteError();
  const { slug, pack, service, id } = useParams();
  const Title = pack || service || id ? "h1" : "h2";
  const retry = useRevalidator();
  const requestFocus = useContext(RetryFocus);
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <section
      className="wrap game-content-error"
      aria-labelledby="game-content-error-title"
    >
      <meta name="robots" content="noindex,nofollow" />
      <Title id="game-content-error-title">
        {missing
          ? t("gameShell.thisOptionIsUnavailable", {
              defaultValue: "This option is unavailable",
            })
          : t("gameShell.thisSectionCouldNotLoad", {
              defaultValue: "This section didn’t load",
            })}
      </Title>
      <p>
        {missing
          ? t("gameShell.itMayHaveBeenChangedOrRemoved", {
              defaultValue:
                "It may have changed or been removed. This game’s other services are still available.",
            })
          : t("gameShell.pleaseTryAgainNoOrderOrPayment", {
              defaultValue:
                "Try again. Opening this page did not create an order or payment.",
            })}
      </p>
      {!missing && (
        <Button
          className="button"
          onClick={() => {
            requestFocus();
            void retry.revalidate();
          }}
          busy={retry.state === "loading"}
          busyLabel={t("gameShell.loadingSection", {
            defaultValue: "Loading section…",
          })}
        >
          {t("gameShell.retryThisSection", {
            defaultValue: "Retry this section",
          })}
        </Button>
      )}
      <Link
        preventScrollReset
        className="button"
        to={`/games/${encodeURIComponent(slug ?? "")}`}
      >
        {t("gameShell.backToGameServices", {
          defaultValue: "Back to game services",
        })}
      </Link>
    </section>
  );
}

export function GameUnavailable() {
  const { t } = useI18n("catalog");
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
          ? t("gameShell.gameUnavailablePLAYORA", {
              defaultValue: "Game unavailable — PLAYORA",
            })
          : t("gameShell.gameTemporarilyUnavailablePLAYORA", {
              defaultValue: "Game temporarily unavailable — PLAYORA",
            })}
      </title>
      <h1>
        {missing
          ? t("gameShell.gameUnavailable", { defaultValue: "Game unavailable" })
          : t("gameShell.weCouldnTLoadThisGame", {
              defaultValue: "We couldn't load this game",
            })}
      </h1>
      <p>
        {missing
          ? t("gameShell.thisGameMayHaveBeenRemovedOr", {
              defaultValue:
                "This game may have been removed or is not published yet.",
            })
          : t("gameShell.pleaseTryAgainShortlyYourExistingOrders", {
              defaultValue:
                "Try again shortly. Your existing orders are still in My account.",
            })}
      </p>
      <Link className="btn" data-variant="primary" to="/games">
        {t("gameShell.chooseAnotherGame", {
          defaultValue: "Choose another game",
        })}
      </Link>
    </main>
  );
}
