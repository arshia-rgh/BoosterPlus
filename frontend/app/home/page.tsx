import { useState } from "react";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import type { HomeContent } from "../site/model";
import type { Listing } from "../catalog/model";
import type { ServiceKind } from "../catalog/public-discovery";
import type { DiscoverySeed } from "../catalog/discovery-loader.server";
import {
  activeServices,
  gameState,
  isOpen,
  type Game,
} from "../catalog/game-state";
import { serviceHref } from "../experience/navigation";
import { Icon } from "../ui/icon";
import { Note } from "../ui/note";
import { GameTag } from "../ui/primitives/surfaces";
import { homeGames } from "./home-games";
import { HomeHero, shortName } from "./hero";
import { ClimbBand, type HomeLadder } from "./climb";
import { HomeOffers, type PricedItems } from "./offers";
import { pictureSources, picturesFor } from "./pictures";
import "./home.css";

export type HomeData = HomeContent & {
  catalog?: Listing | null;
  /** The selected game's rank families and, while boosting is active, its order. */
  ladder?: HomeLadder | null;
  /** The selected game's featured offers, read on the server (card #493). */
  offers?: DiscoverySeed | null;
  /** The selected game's real catalog items when nothing is curated (#384). */
  priced?: PricedItems | null;
  /** The selected game (validated `?game=`, else the lead) and its active
   * services; the header reads it on `/` (card #456). */
  homeGame?: { slug: string; services: ServiceKind[] } | null;
  defaultContent?: boolean;
};

/**
 * Home (card #559; the canvas Main board, DESIGN §7.4): the game rail and
 * hero portal, the climb band, what PLAYORA does for the game, featured
 * offers, every game on one wallet, how buying works, the promises, selling
 * and the questions. Natural section heights; every price and state is real.
 */
export function HomePage({ loaderData }: { loaderData: HomeData }) {
  const { t } = useI18n("home");
  const content = loaderData;
  const games = homeGames(content.catalog);
  const game =
    games.find((item) => item.slug === content.homeGame?.slug) ?? games[0];
  const services = game ? activeServices(game) : [];
  const open = !!game && isOpen(game);
  const defaultContent = content.defaultContent === true;
  return (
    <main id="main" className="home-page" data-register="world">
      {game ? (
        <HomeHero
          games={games}
          game={game}
          climbPath={content.ladder?.order?.path}
        />
      ) : (
        <section className="home-section" aria-labelledby="home-title">
          <div className="wrap home-stack">
            <h1 id="home-title" className="home-display">
              {t("hero.titleNoGame", {
                defaultValue: "Boosts, in‑game items and accounts.",
              })}
            </h1>
            <Note tone={content.catalog ? "info" : "warning"}>
              {content.catalog
                ? t("hero.noGames", { defaultValue: "No games are open yet." })
                : t("hero.gamesFailed", {
                    defaultValue: "Games could not load.",
                  })}
            </Note>
            <Link
              className="btn home-wallet-cta"
              data-variant="secondary"
              to="/games"
            >
              {t("wallet.allGames", { defaultValue: "See all games" })}
            </Link>
          </div>
        </section>
      )}
      {game && content.ladder && (
        <ClimbBand
          key={`climb-${game.slug}`}
          slug={game.slug}
          game={game.name}
          state={gameState(game)}
          ladder={content.ladder}
        />
      )}
      {game && open && <HomeServices game={game} services={services} />}
      {game && open && (
        <HomeOffers
          key={`offers-${game.slug}`}
          slug={game.slug}
          game={game.name}
          services={services}
          seed={content.offers ?? null}
          priced={content.priced ?? null}
        />
      )}
      {games.length > 0 && <EveryGame games={games} />}
      <HowBuying />
      <HomePromises />
      {/* An open game that takes no accounts has nothing to sell into. */}
      {game &&
        (!isOpen(game) ||
          (services.includes("accounts") && (game.intake_enabled ?? true))) && (
          <SellBanner game={game} services={services} games={games} />
        )}
      <HomeQuestions
        content={content}
        defaultContent={defaultContent}
        games={games}
      />
    </main>
  );
}

const serviceOrder: ServiceKind[] = ["boost", "shop", "accounts", "news"];

/** "What PLAYORA does for [game] players": a card per active service. */
function HomeServices({
  game,
  services,
}: {
  game: Game;
  services: readonly ServiceKind[];
}) {
  const { t } = useI18n("home");
  // The board's words name Mobile Legends goods ("Diamonds", "heroes");
  // every other game gets neutral ones (#372).
  const mlbb = game.slug === "mobile-legends";
  const shown = serviceOrder.filter((service) => services.includes(service));
  if (!shown.length) return null;
  const copy: Record<
    ServiceKind,
    { title: string; body: string; cta: string }
  > = {
    boost: {
      title: t("services.boost.title", { defaultValue: "Boosting" }),
      body: mlbb
        ? t("services.boost.body", {
            defaultValue:
              "Pick your current and target rank, then a booster climbs with you or for you.",
          })
        : t("services.boost.bodyOther", {
            defaultValue:
              "Choose the result you want, then a booster plays with you or for you.",
          }),
      cta: t("services.boost.cta", { defaultValue: "Browse boosts" }),
    },
    shop: {
      title: t("services.shop.title", { defaultValue: "Shop" }),
      body: mlbb
        ? t("services.shop.body", {
            defaultValue:
              "Diamonds, passes and bundles, delivered to the game ID you give.",
          })
        : t("services.shop.bodyOther", {
            defaultValue:
              "In-game currency, passes and bundles, delivered to the game ID you give.",
          }),
      cta: t("services.shop.cta", { defaultValue: "Open the shop" }),
    },
    accounts: {
      title: t("services.accounts.title", { defaultValue: "Accounts" }),
      body: mlbb
        ? t("services.accounts.body", {
            defaultValue:
              "Ready accounts with the rank, heroes and skins listed before you buy.",
          })
        : t("services.accounts.bodyOther", {
            defaultValue:
              "Ready accounts with the rank and items listed before you buy.",
          }),
      cta: t("services.accounts.cta", { defaultValue: "Browse accounts" }),
    },
    news: {
      title: t("services.news.title", { defaultValue: "News" }),
      body: t("services.news.body", {
        defaultValue:
          "Patch notes, tier lists and guides for the games we serve.",
      }),
      cta: t("services.news.cta", { defaultValue: "Read the news" }),
    },
  };
  // Only art staff approved is drawn (#374).
  const pictures = game.art_approved
    ? picturesFor(game.slug)?.services
    : undefined;
  return (
    <section className="home-section" aria-labelledby="home-services">
      <div className="wrap home-stack">
        <div className="home-head">
          <h2 id="home-services">
            {t("services.title", {
              defaultValue: "What PLAYORA does for {{game}} players",
              game: shortName(game),
            })}
          </h2>
          <p className="home-muted">
            {shown.length === 4
              ? t("services.leadFour", {
                  defaultValue:
                    "Four ways in. Every one ends in the same calm checkout.",
                })
              : t("services.lead", {
                  defaultValue: "Every way in ends in the same calm checkout.",
                })}
          </p>
        </div>
        <ul className="home-grid home-services" data-count={shown.length}>
          {shown.map((service) => {
            // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
            const item = copy[service];
            // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
            const stem = pictures?.[service];
            const sources = stem ? pictureSources(stem) : undefined;
            return (
              <li key={service}>
                <Link
                  className="ui-card home-service"
                  to={serviceHref(game.slug, service)}
                >
                  {sources && stem && (
                    <span className="home-service-art" aria-hidden="true">
                      <Picture
                        stem={stem}
                        sources={sources}
                        sizes="(min-width: 1024px) 400px, (min-width: 768px) 360px, 460px"
                        width={480}
                        height={240}
                      />
                    </span>
                  )}
                  <span className="home-service-body">
                    <span className="home-h3">{item.title}</span>
                    <span className="home-muted">{item.body}</span>
                    <span className="home-service-cta">
                      {item.cta.slice(0, tail(item.cta))}
                      {/* The arrow stays on the last word's line. */}
                      <span className="home-nowrap">
                        {item.cta.slice(tail(item.cta))}
                        <Icon name="arrow-right" directional />
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** A decorative picture, lazy: nothing below the hero is the largest paint. */
function Picture({
  stem,
  sources,
  sizes,
  width,
  height,
}: {
  stem: string;
  sources: NonNullable<ReturnType<typeof pictureSources>>;
  sizes: string;
  width: number;
  height: number;
}) {
  return (
    <picture>
      <source type="image/avif" srcSet={sources.avif} sizes={sizes} />
      <img
        className="home-art"
        data-picture={stem}
        src={sources.src}
        srcSet={sources.webp}
        sizes={sizes}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}

/** Where a label's last word starts (its last character when it has no
 * spaces, as in Japanese or Chinese). */
function tail(label: string) {
  const space = label.lastIndexOf(" ");
  return space >= 0 ? space + 1 : Math.max(0, label.length - 1);
}

/** "Every game, one wallet": the open and coming games, from their states. */
function EveryGame({ games }: { games: readonly Game[] }) {
  const { t, locale } = useI18n("home");
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const open = games.filter(isOpen).map((game) => game.name);
  // Paused games have launched; only games not open yet are "coming".
  const coming = games
    .filter((game) => gameState(game) === "notOpen")
    .map((game) => game.name);
  // Every game keeps its tile; only art staff approved is drawn (#374).
  const tiles = games.flatMap((game) => {
    const pictures = picturesFor(game.slug);
    if (!pictures) return [];
    const sources = game.art_approved
      ? pictureSources(pictures.collage)
      : undefined;
    return [{ game, pictures, sources }];
  });
  const drawn = tiles.filter((tile) => tile.sources);
  return (
    <section className="home-band home-wallet" aria-labelledby="home-wallet">
      <div className="wrap home-wallet-wrap">
        <div className="home-wallet-copy">
          <h2 id="home-wallet">
            {t("wallet.title", { defaultValue: "Every game, one wallet" })}
          </h2>
          <p className="home-lead">
            {[
              open.length > 0 &&
                t("wallet.open", {
                  defaultValue: "{{games}} is open now.",
                  defaultValue_other: "{{games}} are open now.",
                  count: open.length,
                  games: list.format(open),
                }),
              coming.length > 0 &&
                t("wallet.coming", {
                  defaultValue:
                    "{{games}} are not open yet. Each has its own ranks and services, all paid from the same balance.",
                  defaultValue_one:
                    "{{games}} is not open yet. It has its own ranks and services, paid from the same balance.",
                  count: coming.length,
                  games: list.format(coming),
                }),
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
          <ul className="home-tags">
            {games.map((game) => (
              <li key={game.slug}>
                <GameTag game={game.slug}>
                  <bdi>{game.name}</bdi>
                </GameTag>
              </li>
            ))}
          </ul>
          <Link
            className="btn home-wallet-cta"
            data-variant="secondary"
            to="/games"
          >
            {t("wallet.allGames", { defaultValue: "See all games" })}
            <Icon name="arrow-right" directional />
          </Link>
        </div>
        {tiles.length > 0 && (
          <div
            className="home-collage"
            {...(drawn.length > 0
              ? {
                  role: "img",
                  "aria-label": t("wallet.collage", {
                    defaultValue: "Artwork from {{games}}",
                    games: list.format(drawn.map((tile) => tile.game.name)),
                  }),
                }
              : { "aria-hidden": true })}
          >
            {tiles.map(({ game, pictures, sources }) => (
              <div
                className="home-tile"
                key={game.slug}
                data-game={game.slug}
                data-closed={!isOpen(game) || undefined}
              >
                {sources && (
                  <Picture
                    stem={pictures.collage}
                    sources={sources}
                    sizes="400px"
                    width={480}
                    height={270}
                  />
                )}
                <span className="home-tile-label" aria-hidden="true">
                  {pictures.short}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function HowBuying() {
  const { t } = useI18n("home");
  const steps = [
    [
      t("buying.choose", { defaultValue: "Choose" }),
      t("buying.chooseBody", {
        defaultValue: "A climb, a pack or an account.",
      }),
    ],
    [
      t("buying.details", { defaultValue: "Details" }),
      t("buying.detailsBody", {
        defaultValue: "Your server, preferences and game ID.",
      }),
    ],
    [
      t("buying.review", { defaultValue: "Review" }),
      t("buying.reviewBody", {
        defaultValue: "Check the order and accept its terms.",
      }),
    ],
    [
      t("buying.pay", { defaultValue: "Pay" }),
      t("buying.payBody", {
        defaultValue: "Pay from your wallet. Top up if you need to.",
      }),
    ],
  ];
  return (
    <section className="home-section" aria-labelledby="home-buying">
      <div className="wrap home-stack">
        <h2 id="home-buying">
          {t("buying.title", { defaultValue: "How buying works" })}
        </h2>
        <ol className="home-grid home-steps">
          {steps.map(([title, body], index) => (
            <li className="ui-card" key={title}>
              <span className="home-step" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className="home-h3">{title}</h3>
              <p className="home-muted">{body}</p>
            </li>
          ))}
        </ol>
        <p className="home-links">
          <Link className="btn" data-variant="text" to="/terms">
            {t("buying.paymentTerms", { defaultValue: "Payment terms" })}
          </Link>
          <Link className="btn" data-variant="text" to="/how-it-works">
            {t("buying.howItWorks", { defaultValue: "How PLAYORA works" })}
          </Link>
        </p>
      </div>
    </section>
  );
}

/**
 * The three published promises (card #384), each in the words of the terms
 * and linked to its clause. Clause anchors are the policy page's block
 * index (`site/policy-text.tsx`) in the published terms
 * `playora-terms-2026-11-03-wallet`; `home/promises.test.tsx` pins them.
 */
export const promiseLinks = {
  refund: "/policies/refunds#policy-refunds-clause-0",
  damage: "/policies/refunds#policy-refunds-clause-12",
  disputes: "/policies/complaints#policy-complaints-clause-7",
} as const;

const promiseIcons = {
  refund: (
    <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4" />
  ),
  damage: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  disputes: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
};

function HomePromises() {
  const { t, formatNumber } = useI18n("home");
  const promises = [
    {
      key: "refund",
      title: t("promises.refundTitle", { defaultValue: "Full refund" }),
      body: t("promises.refund", {
        defaultValue:
          "If we fail an agreed deliverable or condition of your order, you get 100% of its purchase payment back. Partial work does not reduce it.",
      }),
    },
    {
      key: "damage",
      title: t("promises.damageTitle", { defaultValue: "Account damage" }),
      body: t("promises.damage", {
        defaultValue:
          "If our team damages your account while providing a service, we pay fair monetary compensation for the verified harm, separately from any refund.",
      }),
    },
    {
      key: "disputes",
      title: t("promises.disputesTitle", {
        defaultValue: "Disputes and appeals",
      }),
      body: t("promises.disputes", {
        defaultValue:
          "You can normally report a problem for {{days}} days after a boost or shop order completes, and ask for a second review of any decision.",
        // The published terms' dispute window (complaints clause 3).
        days: formatNumber(365),
      }),
    },
  ] as const;
  return (
    <section className="home-section" aria-labelledby="home-promises">
      <div className="wrap home-stack">
        <h2 id="home-promises">
          {t("promises.label", { defaultValue: "Our promises" })}
        </h2>
        <ul className="home-grid home-promises">
          {promises.map((promise) => (
            <li className="ui-card" key={promise.key}>
              <svg
                className="home-promise-icon"
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="20"
                height="20"
              >
                {promiseIcons[promise.key]}
              </svg>
              <h3 className="home-h3">{promise.title}</h3>
              <p className="home-muted">{promise.body}</p>
              <Link
                className="home-link home-small"
                to={promiseLinks[promise.key]}
              >
                {t("promises.read", { defaultValue: "Read the policy" })}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** "Sell your [game] account": the steps, and the start while intake is open. */
function SellBanner({
  game,
  services,
  games,
}: {
  game: Game;
  services: readonly ServiceKind[];
  games: readonly Game[];
}) {
  const { t } = useI18n("home");
  const pictures = picturesFor(game.slug);
  const sources =
    pictures && game.art_approved ? pictureSources(pictures.sell) : undefined;
  const intake =
    isOpen(game) &&
    services.includes("accounts") &&
    (game.intake_enabled ?? true);
  const openGame = games.find(
    (item) => item.slug !== game.slug && isOpen(item),
  );
  return (
    <section className="home-section" aria-labelledby="home-sell">
      <div className="wrap">
        <div
          className="home-sell"
          data-game={game.slug}
          data-closed={!isOpen(game) || undefined}
        >
          {pictures && sources && (
            <span className="home-sell-art" aria-hidden="true">
              <Picture
                stem={pictures.sell}
                sources={sources}
                sizes="(min-width: 768px) 1248px, 840px"
                width={1920}
                height={1080}
              />
            </span>
          )}
          <span className="home-shade-start" aria-hidden="true" />
          <div className="home-sell-copy">
            <h2 id="home-sell">
              {t("sell.title", {
                defaultValue: "Sell your {{game}} account",
                game: game.name,
              })}
            </h2>
            <ol className="home-sell-steps">
              <li>
                {t("sell.step1", {
                  defaultValue:
                    "Tell us about the account and add screenshots.",
                })}
              </li>
              <li>
                {t("sell.step2", {
                  defaultValue: "Our team reviews it and sends a proposal.",
                })}
              </li>
              <li>
                {t("sell.step3", {
                  defaultValue: "Accept, and we list and sell it for you.",
                })}
              </li>
            </ol>
            {intake ? (
              <Link
                className="btn home-sell-cta"
                data-variant="primary"
                data-size="lg"
                to={`/sell/new?slug=${encodeURIComponent(game.slug)}`}
              >
                {t("sell.start", { defaultValue: "Start selling" })}
              </Link>
            ) : (
              <Note tone="info">
                {gameState(game) === "paused"
                  ? t("sell.paused", {
                      defaultValue:
                        "{{game}} is paused for now, so it takes no accounts.",
                      game: game.name,
                    })
                  : t("sell.closed", {
                      defaultValue:
                        "{{game}} is not open yet, so it takes no accounts.",
                      game: game.name,
                    })}
                {openGame &&
                  !isOpen(game) &&
                  ` ${t("hero.otherOpen", {
                    defaultValue: "{{game}} is open now.",
                    game: openGame.name,
                  })}`}
              </Note>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The default questions (the canvas's four); published ones replace them. */
const defaultFaqKeys = ["pay", "signIn", "booster", "games"] as const;

function HomeQuestions({
  content,
  defaultContent,
  games,
}: {
  content: HomeContent;
  defaultContent: boolean;
  games: readonly Game[];
}) {
  const { t, locale } = useI18n("home");
  const [open, setOpen] = useState<number | null>(null);
  // Published home content is authored in English; the defaults are translated.
  const authored = defaultContent ? undefined : "en";
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const openNames = games.filter(isOpen).map((game) => game.name);
  const faqs = content.faqs.slice(0, 8).map((faq, index) => {
    const key = defaultContent ? defaultFaqKeys.at(index) : undefined;
    if (!key) return faq;
    return {
      question: t(`faq.${key}.question`, { defaultValue: faq.question }),
      // "Which games are open?" is answered from the games' real states.
      answer:
        key === "games"
          ? openNames.length
            ? t("faq.games.answerOpen", {
                defaultValue:
                  "{{games}} is open now. Every other game shows Not open yet or Paused.",
                defaultValue_other:
                  "{{games}} are open now. Every other game shows Not open yet or Paused.",
                count: openNames.length,
                games: list.format(openNames),
              })
            : t("faq.games.answerNone", {
                defaultValue:
                  "No game is open yet. Each game shows Not open yet or Paused.",
              })
          : t(`faq.${key}.answer`, { defaultValue: faq.answer }),
    };
  });
  // R-036: the 24/7 line only when the published site content says so.
  const around = /24\s*\/\s*7/.test(content.support_hours);
  return (
    <section className="home-section" aria-labelledby="home-questions">
      <div className="wrap home-questions">
        <div className="home-questions-head">
          <h2 id="home-questions">
            {t("faq.title", { defaultValue: "Questions" })}
          </h2>
          {around && (
            <p className="home-muted">
              {t("faq.support", { defaultValue: "Support answers 24/7" })}
            </p>
          )}
          <Link className="home-link" to="/how-it-works">
            {t("faq.more", { defaultValue: "More answers in How it works" })}
          </Link>
        </div>
        <div className="home-faq">
          {faqs.map((faq, index) => {
            const expanded = open === index;
            const id = `home-faq-${String(index)}`;
            return (
              <div className="home-faq-item" key={id}>
                <h3>
                  <button
                    type="button"
                    id={`${id}-trigger`}
                    className="home-faq-trigger"
                    aria-expanded={expanded}
                    aria-controls={id}
                    onClick={() => {
                      setOpen(expanded ? null : index);
                    }}
                  >
                    <bdi dir="auto" lang={authored}>
                      {faq.question}
                    </bdi>
                    <span className="home-faq-mark" aria-hidden="true">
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
                  <p className="home-muted" dir="auto" lang={authored}>
                    {faq.answer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
