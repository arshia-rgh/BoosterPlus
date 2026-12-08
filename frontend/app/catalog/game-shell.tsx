import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import { isCustomBoostPath } from "./boost-urls";
import type { ResourceSeed } from "../orders/resource";
import type { DiscoveryView } from "./public-discovery";
import { GameBanner, GameThumbnail, hasGameBanner } from "./game-thumbnail";
import CustomBoostAction from "./custom-boost-action";
import "./service-tiles.css";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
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
import { publicDescription } from "./game-state";
import {
  capabilitiesFor,
  serviceLabel,
  selectedService,
  type ServiceKind,
} from "./public-discovery";
import { serviceHref } from "../experience/navigation";
import { Disclosure } from "../ui/primitives/disclosure";
import { FavoriteButton } from "../orders/favorites";
import type { Release } from "./model";
import "./game-shell.css";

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
  // P-5: the banner falls back to the shipped header if its file fails.
  const [bannerFailed, setBannerFailed] = useState("");
  const failBanner = useCallback(() => {
    setBannerFailed(release.slug);
  }, [release.slug]);
  const banner =
    hasGameBanner(release.slug, release.art_approved) &&
    bannerFailed !== release.slug;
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
  // Card #370: never a not-open game's description.
  const lead = firstSentence(publicDescription(release));
  const faq = release.configuration.faqs.length > 0 && (
    <section className="game-faq game-band" aria-labelledby="game-faq-title">
      <h2 id="game-faq-title">
        {t("gameShell.questionsAbout", {
          defaultValue: "Questions about {{game}}",
          game: release.configuration.name,
        })}
      </h2>
      {release.configuration.faqs.map((faq, i) => (
        <Disclosure
          key={i}
          summary={
            <bdi dir="auto" lang="en">
              {faq.question}
            </bdi>
          }
          headingLevel={3}
        >
          <p dir="auto" lang="en">
            {faq.answer}
          </p>
        </Disclosure>
      ))}
    </section>
  );
  const localPanel = (
    <div
      key={retryGeneration}
      ref={localContent}
      className="game-local-content game-band"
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
      {t("gameShell.orderingIsPausedForThisGame", {
        defaultValue: "Ordering is paused for this game.",
      })}
    </p>
  );
  if (detail) {
    // The game bar sits between the header and main (DESIGN §7.1). Same tree
    // shape as the list branch below (Provider → GameBar, main), so opening
    // an item keeps the shell and the bar mounted instead of rebuilding them.
    return (
      <>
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
      </>
    );
  }
  return (
    <>
      {/* R-038: every game page, the hub included, has the game bar. */}
      <GameBar release={release} />
      <main
        id="main"
        className="game-shell"
        data-register="world"
        data-hub={hub || undefined}
      >
        {/* R-039 as amended by P-5: a game with owner-approved art shows it
            once, as a 21:9 banner beside the h1 from 1024 and above it
            below; any other game keeps the 160 × 90 thumbnail beside its
            name, or its name alone. */}
        {hub && (
          <header
            className="wrap game-hub-header"
            data-banner={banner || undefined}
          >
            {banner && (
              <GameBanner
                slug={release.slug}
                approved={release.art_approved}
                onFail={failBanner}
              />
            )}
            <div className="game-hub-text">
              {/* Round 6 (all five): the thumbnail sits beside the h1
                  from 768 px, top-aligned, and above it on phones. */}
              <div className="game-hub-title">
                {!banner && (
                  <GameThumbnail
                    slug={release.slug}
                    approved={release.art_approved}
                  />
                )}
                <h1 className="display">{release.configuration.name}</h1>
              </div>
              {lead && (
                <p className="game-hub-lead" dir="auto" lang="en">
                  {lead}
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
          </header>
        )}
        <div className="wrap">
          {!hub && (
            <h1 className="game-section-title">
              {sectionTitle(release.configuration.name, pathname, selected, t)}
            </h1>
          )}
          <GameDiscovery
            release={release}
            refreshRelease={() => {
              void revalidator.revalidate();
            }}
            selected={selected}
            action={<CustomBoostAction key={focusPath} release={release} />}
            // F-05: the catalog's FAQ entries carry no service tag and are
            // about boosting, so they show on the hub and the boosting pages
            // only; shop, accounts and news show none.
            after={hub || selected === "boost" ? faq : null}
            discoverySeed={discoverySeed}
          >
            {!hub && paused}
            {localPanel}
          </GameDiscovery>
        </div>
      </main>
    </>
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
  t: TFunction,
) {
  const section = pathname.split("/")[3] ?? "";
  if (section === "reviews")
    return t("gameShell.sectionReviews", {
      defaultValue: "{{game}} reviews",
      game,
    });
  if (selected === "boost")
    return t("gameShell.sectionBoost", {
      defaultValue: "{{game}} boosting",
      game,
    });
  if (selected)
    return t(`gameShell.section${selected}`, {
      defaultValue: `{{game}} ${selected}`,
      game,
    });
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
  const { t } = useI18n("catalog");
  const { pathname, search } = useLocation();
  const capabilities = capabilitiesFor(release, t);
  const slug = release.slug;
  const current = (kind: ServiceKind | "reviews") =>
    kind === "boost"
      ? /\/(services|packages|boosting)(\/|$)/.test(pathname) ||
        new URLSearchParams(search).get("service") === "boost"
      : pathname.startsWith(`/games/${slug}/${kind}`);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    // Centre the current item by scrolling the bar's own scroller, and only
    // when it overflows. scrollIntoView would also move the browser's
    // sequential focus starting point to that link, so the first Tab would
    // skip the skip link and the header (round 7, WCAG 2.4.1 and 2.4.3).
    const item = bar.current?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    let scroller = item?.parentElement ?? null;
    while (scroller && scroller !== bar.current) {
      if (scroller.scrollWidth > scroller.clientWidth) break;
      scroller = scroller.parentElement;
    }
    if (!item || !scroller || scroller.scrollWidth <= scroller.clientWidth)
      return;
    const left =
      item.getBoundingClientRect().left -
      scroller.getBoundingClientRect().left +
      scroller.scrollLeft;
    scroller.scrollTo({
      left: left - (scroller.clientWidth - item.offsetWidth) / 2,
    });
  }, [pathname, search]);
  return (
    <nav
      ref={bar}
      className="game-bar"
      aria-label={t("gameShell.sectionsFor", {
        defaultValue: "{{game}} sections",
        game: release.configuration.name,
      })}
    >
      <div className="wrap game-bar-inner">
        {/* On the hub the game's own link is the current item, so the hub
            has one underline, here, like every section. */}
        <Link
          className="game-bar-game"
          to={`/games/${slug}`}
          aria-current={
            pathname.replace(/\/$/, "") === `/games/${slug}`
              ? "page"
              : undefined
          }
        >
          <span>{release.configuration.name}</span>
        </Link>
        <ul className="game-bar-links">
          {barServices.map(({ kind }) => {
            const label = serviceLabel(kind, t);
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
                    {t("gameCards.servicePaused", {
                      defaultValue: "{{service}} · paused",
                      service: label,
                    })}
                    <span className="visually-hidden">
                      :{" "}
                      {policy.authored ? (
                        <span lang="en" dir="auto">
                          {policy.reason}
                        </span>
                      ) : (
                        policy.reason ||
                        t("gameShell.serviceUnavailable", {
                          defaultValue: "{{service}} isn't available right now",
                          service: label,
                        })
                      )}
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
              {t("gameShell.reviews", { defaultValue: "Reviews" })}
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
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
      className="game-content-error"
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
            ? t("gameShell.loadingSection", {
                defaultValue: "Loading section…",
              })
            : t("gameShell.retryThisSection", {
                defaultValue: "Retry this section",
              })}
        </button>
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
