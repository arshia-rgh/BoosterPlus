import { Suspense, useEffect, useId, useRef, useState } from "react";
import { preloadModule } from "react-dom";
import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { Link } from "../portal-router";
import { BuyingSteps } from "../site/buying-steps";
import { defaultHome } from "../site/content";
import type { HomeContent } from "../site/model";
import type { Listing } from "../catalog/model";
import { countOf, useLiveFigures } from "../catalog/live-figures";
import { useCatalogFigures } from "../catalog/use-catalog-figures";
import { type ServiceKind } from "../catalog/public-discovery";
import { serviceHref } from "../experience/navigation";
import { ServiceRows, serviceLine } from "../catalog/service-rows";
import { Disclosure } from "../ui/primitives/disclosure";
import { Icon } from "../ui/icon";
import { HomeFeatured } from "./featured";
import { HomeReviews } from "./reviews";
import { HomePrices, type PricedItems } from "./prices";
import type { HeroClimb } from "./hero-climb";
import { activeServices, gameState, type Game } from "../catalog/game-state";
import { homeGames, serviceState } from "./home-games";
import { FavoriteButton } from "../orders/favorites";
import { GameKeys, usePendingGame } from "./game-keys";
import { stageFor, type Stage } from "./stage";
import { BoostLink, GreyedTool, useTool, type GreyedProps } from "./slot";
import type { ToolView } from "./tool-view";
import { Aperture } from "./aperture";
import "./home.css";

export type HomeData = HomeContent & {
  catalog?: Listing | null;
  heroClimb?: HeroClimb | null;
  /** The selected game's price-free tool view (card #456). */
  toolView?: ToolView | null;
  /** The selected game (validated `?game=`, else the lead) and its active
   * services; the header reads it on `/` (card #456). */
  homeGame?: { slug: string; services: ServiceKind[] } | null;
  /** The selected game's real catalog items for the priced band (#384). */
  priced?: PricedItems | null;
  /** The selected tool's built files, preloaded with the first HTML. */
  toolAssets?: string[];
  defaultContent?: boolean;
};

const serviceCopy = (
  t: Translator,
  catalogT: Translator,
): Record<ServiceKind, { label: string; line: string; noun?: string }> => ({
  boost: {
    label: t("page.serviceLabels.boost", { defaultValue: "Boosting" }),
    line: serviceLine("boost", catalogT),
    noun: "options",
  },
  shop: {
    label: t("page.serviceLabels.shop", { defaultValue: "Shop" }),
    line: serviceLine("shop", catalogT),
    noun: "items",
  },
  accounts: {
    label: t("page.serviceLabels.accounts", { defaultValue: "Accounts" }),
    line: serviceLine("accounts", catalogT),
    noun: "accounts",
  },
  news: {
    label: t("page.serviceLabels.news", { defaultValue: "News" }),
    line: serviceLine("news", catalogT),
  },
});

/** The h1's catalog key and English default (card #456, O2): the game's
 * authored sentence only while every service it names is active. */
function headline(
  game: Game | undefined,
  stage: Stage,
  services: readonly ServiceKind[],
): [string, string] {
  if (!game)
    return ["page.headlineGames", "Boosts, in-game items and accounts."];
  const { sentence } = stage;
  return sentence.claims.every((service) => services.includes(service))
    ? [sentence.key, sentence.defaults]
    : ["page.headlineOnPlayora", "<game>{{game}}</game> on PLAYORA."];
}

/**
 * Home (BT-05; R-020, R-032 to R-036; card #456). Natural section heights,
 * nothing pinned or scroll-linked: the game switcher, then the selected
 * game's stage (its h1, its state line and its own hero tool and aperture),
 * the service rows, How buying works, featured offers, selling, reviews and
 * the questions. Every part of a service that is not active is left out.
 */
export function HomePage({
  loaderData = defaultHome,
}: { loaderData?: HomeData } = {}) {
  const { t, i18n, locale } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const copy = serviceCopy(t, catalogT);
  const content = loaderData;
  const figures = useLiveFigures(useCatalogFigures());
  const sheets = (content.toolAssets ?? []).filter((href) =>
    href.endsWith(".css"),
  );
  // React hoists these modulepreloads into the head of the server HTML.
  for (const href of content.toolAssets ?? [])
    if (!sheets.includes(href)) preloadModule(href);
  const games = homeGames(content.catalog);
  const game =
    games.find((item) => item.slug === content.homeGame?.slug) ?? games[0];
  const stage = stageFor(game?.slug);
  const services = game ? activeServices(game) : [];
  const title = headline(game, stage, services);
  const accountsOpen =
    !!game && services.includes("accounts") && (game.intake_enabled ?? true);
  const defaultContent =
    content === defaultHome || content.defaultContent === true;
  // Published home content is authored in English; the defaults are translated.
  const authored = defaultContent ? undefined : "en";
  const faqKeys = [
    "customBoost",
    "playTogether",
    "fixedPackages",
    "followOrder",
    "sellAccount",
  ];
  // A game's own copy (its stage's overrides) in place of a default key.
  // eslint-disable-next-line security/detect-object-injection -- key is one of this page's own catalog keys.
  const own = (key: string) => stage.copy[key] ?? key;
  const faqs = content.faqs.slice(0, 8).map((faq, index) => {
    const key = faqKeys.at(index);
    return defaultContent && key
      ? {
          question: t(own(`page.defaultFaq.${key}.question`), {
            defaultValue: faq.question,
          }),
          answer: t(own(`page.defaultFaq.${key}.answer`), {
            defaultValue: faq.answer,
          }),
        }
      : faq;
  });
  // R-036: the 24/7 line only when the published site content says so.
  const around = /24\s*\/\s*7/.test(content.support_hours);
  const pending = usePendingGame(games[0]);
  const busy = !!game && !!pending && pending !== game.slug;
  // One polite announcement after a switch renders the new stage (#373);
  // never on the first render.
  const [announcement, setAnnouncement] = useState("");
  const shown = useRef(game?.slug);
  useEffect(() => {
    if (!game || shown.current === game.slug) return;
    shown.current = game.slug;
    setAnnouncement(stateAnnouncement(game, t, catalogT, locale));
  }, [game, t, catalogT, locale]);
  return (
    <main id="main" className="home-page" data-register="world">
      {/* Card #461: the tool's sheets style the first paint. In place, not
          hoisted, so they follow the root sheet that declares the cascade
          layer order. The fragment keeps Vite from taking them for its own
          (it would then skip its head copy, and these leave with the page):
          the same file, from the cache, stays for later pages. */}
      {sheets.map((href) => (
        <link key={href} rel="stylesheet" href={`${href}#home-tool`} />
      ))}
      <section className="home-hero" aria-labelledby="home-title">
        {game && content.catalog && (
          <GameKeys games={games} selected={game.slug} />
        )}
        <div className="wrap home-stage" aria-busy={busy || undefined}>
          {/* D6. No entrance animation: the h1 is the first paint (R-033). */}
          <h1 id="home-title" className="display home-title">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={title[0]}
              defaults={title[1]}
              values={{
                // The game name never splits across headline lines, unless
                // it is longer than the 14ch measure can hold (League of
                // Legends, World of Warcraft): then it breaks between words,
                // never inside one (card #462).
                game:
                  locale === "en" || (game?.name.length ?? 0) > 14
                    ? game?.name
                    : game?.name.replaceAll(" ", "\u00a0"),
              }}
              components={{ game: <bdi /> }}
            />
          </h1>
          {game ? (
            // Outside the keyed stage: a switch keeps the old stage (busy)
            // until the new tool has loaded, never a stage without it.
            <Suspense fallback={null}>
              <GameStage
                key={game.slug}
                game={game}
                stage={stage}
                services={services}
                copy={copy}
                climb={content.heroClimb ?? null}
                view={content.toolView ?? null}
                announce={setAnnouncement}
              />
            </Suspense>
          ) : (
            <p className="home-empty">
              {content.catalog
                ? t("page.noGames", { defaultValue: "No games are open yet." })
                : t("page.gamesFailed", {
                    defaultValue: "Games could not load.",
                  })}{" "}
              <Link className="standalone-link" to="/games">
                {t("page.seeAllGames", { defaultValue: "See all games" })}
              </Link>
            </p>
          )}
        </div>
        <p className="visually-hidden" role="status">
          {announcement}
        </p>
      </section>
      {game && stage.aperturePlacement === "after-hero" && (
        // O12: the picture after the hero, in the hero's band (not counted
        // by the band alternation, home.css).
        <div className="wrap home-after-hero">
          <Aperture
            stage={stage}
            name={game.name}
            approved={game.art_approved}
          />
        </div>
      )}

      {game && services.length > 0 && (
        <HomeServiceRows
          game={game}
          services={services}
          figures={figures}
          copy={copy}
        />
      )}

      <section className="home-section" aria-labelledby="home-buying">
        {/* Card #384: the steps beside the payment note and the three
            published promises, one band across the width. */}
        <div className="wrap home-buying">
          <h2 id="home-buying">
            {t("page.howBuyingWorks", { defaultValue: "How buying works" })}
          </h2>
          <BuyingSteps />
          <div className="home-payment" data-register="ledger">
            <HomePromises />
            <p>
              {t("page.payFromYourPLAYORAWalletTopUp", {
                defaultValue:
                  "Pay from your PLAYORA wallet. Top up with crypto on NOWPayments’ secure page. Withdrawals are paid in USDT on BNB Smart Chain.",
              })}
            </p>
            <p className="home-payment-links">
              <Link className="standalone-link" to="/terms">
                {t("page.paymentTerms", { defaultValue: "Payment terms" })}
              </Link>
              <Link className="standalone-link" to="/how-it-works">
                {t("page.howPLAYORAWorks", {
                  defaultValue: "How PLAYORA works",
                })}
              </Link>
            </p>
          </div>
        </div>
      </section>

      {game && services.length > 0 && (
        <HomeFeatured
          slug={game.slug}
          game={game.name}
          services={services}
          fallback={
            content.priced && (
              <HomePrices
                slug={game.slug}
                game={game.name}
                items={content.priced}
              />
            )
          }
        />
      )}

      {accountsOpen && (
        <section className="home-section" aria-labelledby="home-sell">
          <div className="wrap home-sell">
            <h2 id="home-sell">
              {t("page.sellGameAccount", {
                defaultValue: "Sell your {{game}} account",
                game: game.name,
              })}
            </h2>
            <ol className="home-sell-steps">
              <li>
                {t(own("page.submitItWithScreenshotsAndASkins"), {
                  defaultValue: "Submit it with screenshots and a skins video.",
                })}
              </li>
              <li>
                {t("page.getAnOfferWithThePriceTiming", {
                  defaultValue: "Get an offer with the price, timing and fees.",
                })}
              </li>
              <li>
                {t("page.getPaidWhenItSells", {
                  defaultValue: "Get paid on the terms in your offer.",
                })}
              </li>
            </ol>
            <Link className="btn" data-variant="secondary" to="/sell/new">
              {t("page.startSelling", { defaultValue: "Start selling" })}
            </Link>
          </div>
        </section>
      )}

      {game && <HomeReviews game={game} />}

      <section className="home-section" aria-labelledby="home-questions">
        <div className="wrap home-questions">
          <div>
            <h2 id="home-questions">
              {t("page.questions", { defaultValue: "Questions" })}
            </h2>
            {around && (
              <p className="home-muted">
                {t("page.supportAnswers247", {
                  defaultValue: "Support answers 24/7",
                })}
              </p>
            )}
            <p>
              <Link className="standalone-link" to="/how-it-works">
                {t("page.moreAnswers", {
                  defaultValue: "More answers in How it works",
                })}{" "}
                <Icon name="arrow-right" directional size="sm" />
              </Link>
            </p>
          </div>
          <div>
            {faqs.map((faq) => (
              <Disclosure
                key={faq.question}
                summary={
                  <bdi dir="auto" lang={authored}>
                    {faq.question}
                  </bdi>
                }
                headingLevel={3}
              >
                <p dir="auto" lang={authored}>
                  {faq.answer}
                </p>
              </Disclosure>
            ))}
          </div>
        </div>
        {content.notice && (
          <p
            className="wrap home-notice"
            dir={defaultContent ? undefined : "auto"}
            lang={authored}
          >
            {defaultContent
              ? t("page.defaultNotice", { defaultValue: content.notice })
              : content.notice}
          </p>
        )}
      </section>
      <HomeClosing game={game} services={services} />
    </main>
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
    <ul
      className="home-promises"
      aria-label={t("promises.label", { defaultValue: "Our promises" })}
    >
      {promises.map((promise) => (
        <li key={promise.key}>
          <Link className="standalone-link" to={promiseLinks[promise.key]}>
            {promise.title}
          </Link>
          <p>{promise.body}</p>
        </li>
      ))}
    </ul>
  );
}

/**
 * The page's last band (card #384): hands the visitor to the rank picker
 * (the boosting page's ladder) or the shop, else to the games directory.
 */
function HomeClosing({
  game,
  services,
}: {
  game: Game | undefined;
  services: readonly ServiceKind[];
}) {
  const { t } = useI18n("home");
  const labels = {
    boost: t("closing.browseBoosts", { defaultValue: "Browse boosts" }),
    shop: t("tool.openShop", { defaultValue: "Open the shop" }),
    accounts: t("tool.browseAccounts", { defaultValue: "Browse accounts" }),
    news: t("tool.readNews", { defaultValue: "Read the news" }),
  };
  const open = game
    ? (["boost", ...primaryOrder] as const).filter((service) =>
        services.includes(service),
      )
    : [];
  const [first, second] = open;
  return (
    <section
      className="home-section home-closing-band"
      aria-labelledby="home-closing"
    >
      <div className="wrap home-closing">
        <h2 id="home-closing">
          {game && first
            ? t("closing.title", {
                game: game.name,
                defaultValue: "Start with {{game}}",
              })
            : t("closing.allGames", { defaultValue: "More games on PLAYORA" })}
        </h2>
        <p className="home-closing-actions">
          {game && first ? (
            <>
              <Link
                className="btn"
                data-variant="primary"
                to={serviceHref(game.slug, first)}
              >
                {/* eslint-disable-next-line security/detect-object-injection -- first is a ServiceKind. */}
                {labels[first]}
              </Link>
              {second && (
                <Link
                  className="btn"
                  data-variant="secondary"
                  to={serviceHref(game.slug, second)}
                >
                  {/* eslint-disable-next-line security/detect-object-injection -- second is a ServiceKind. */}
                  {labels[second]}
                </Link>
              )}
            </>
          ) : (
            <Link className="btn" data-variant="primary" to="/games">
              {t("page.seeAllGames", { defaultValue: "See all games" })}
            </Link>
          )}
        </p>
      </div>
    </section>
  );
}

// §4: the live primary beside a greyed tool, in this order.
const primaryOrder = ["shop", "accounts", "news"] as const;

type Line = { word: string; dot: boolean; key: string; defaults: string };

/** The state line (card #456, O2), or null while boosting is active. */
function stateLine(game: Game, catalogT: Translator): Line | null {
  const paused = catalogT("gameState.paused", { defaultValue: "Paused" });
  const notOpen = catalogT("gameState.notOpenYet", {
    defaultValue: "Not open yet",
  });
  const state = gameState(game);
  if (state === "paused")
    return {
      word: paused,
      dot: true,
      key: "state.gamePaused",
      defaults: "<game>{{game}}</game> is paused on PLAYORA.",
    };
  if (state === "notOpen")
    return {
      word: notOpen,
      dot: false,
      key: "state.gameNotOpen",
      defaults: "<game>{{game}}</game> isn’t open on PLAYORA yet.",
    };
  const boost = serviceState(game, "boost");
  if (boost === "active") return null;
  return boost === "paused"
    ? {
        word: paused,
        dot: true,
        key: "state.boostPaused",
        defaults: "Boosting is paused for <game>{{game}}</game>.",
      }
    : {
        word: notOpen,
        dot: false,
        key: "state.boostNotOpen",
        defaults: "Boosting isn’t open for <game>{{game}}</game> yet.",
      };
}

/** What the switch announces: "{{game}}: {{state}}" (#373, card #456). */
export function stateAnnouncement(
  game: Game,
  t: Translator,
  catalogT: Translator,
  locale: string,
) {
  // The key's own words: the game's state while it is closed, else its
  // open services without News (game-keys.tsx); the state line says the rest.
  const closed = gameState(game);
  const copy = serviceCopy(t, catalogT);
  const state =
    closed === "paused" || closed === "notOpen"
      ? stateLine(game, catalogT)?.word
      : new Intl.ListFormat(locale, { type: "conjunction" }).format(
          activeServices(game).flatMap((service) =>
            // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
            service === "news" ? [] : [copy[service].label],
          ),
        );
  return t("switcher.announce", {
    defaultValue: "{{game}}: {{state}}",
    game: game.name,
    state,
  });
}

/**
 * The selected game's stage under the h1 (card #456): the state line, the
 * quick service links of an open game, the game's own hero tool (live, or
 * greyed while boosting is paused or off) and its aperture, and for a
 * closed game "Save game to favorites". Keyed by game, so a switch is
 * instant, with no cross-fade.
 */
function GameStage({
  game,
  stage,
  services,
  copy,
  climb,
  view,
  announce,
}: {
  game: Game;
  stage: Stage;
  services: readonly ServiceKind[];
  copy: ReturnType<typeof serviceCopy>;
  climb: HeroClimb | null;
  view: ToolView | null;
  announce: (message: string) => void;
}) {
  const { t, i18n, locale } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const stateId = useId();
  const stateRef = useRef<HTMLParagraphElement>(null);
  const tool = useRef<HTMLDivElement>(null);
  const focusInTool = useRef(false);
  const state = gameState(game);
  const closed = state === "paused" || state === "notOpen";
  const line = stateLine(game, catalogT);
  const boost = serviceState(game, "boost");
  const labels = {
    shop: t("tool.openShop", { defaultValue: "Open the shop" }),
    accounts: t("tool.browseAccounts", { defaultValue: "Browse accounts" }),
    news: t("tool.readNews", { defaultValue: "Read the news" }),
  };
  const kind = primaryOrder.find((service) => services.includes(service));
  const primary = kind
    ? {
        // eslint-disable-next-line security/detect-object-injection -- kind is one of the three primary services.
        label: labels[kind],
        to: serviceHref(game.slug, kind),
      }
    : null;
  // §4: when boosting stops while focus is in the tool, focus moves to the
  // state line and the new state is announced once.
  const wasActive = useRef(boost === "active");
  useEffect(() => {
    const was = wasActive.current;
    wasActive.current = boost === "active";
    if (!was || boost === "active" || !focusInTool.current) return;
    const active = document.activeElement;
    if (active && active !== document.body && !tool.current?.contains(active))
      return;
    focusInTool.current = false;
    stateRef.current?.focus();
    announce(stateAnnouncement(game, t, catalogT, locale));
  }, [boost, game, t, catalogT, locale, announce]);
  return (
    <>
      {line && (
        <p className="home-state" id={stateId} tabIndex={-1} ref={stateRef}>
          <span className="home-state-word">
            {line.dot && <span className="home-state-dot" aria-hidden="true" />}
            {line.word}
          </span>{" "}
          <span className="home-state-sentence">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={line.key}
              defaults={line.defaults}
              values={{ game: game.name }}
              components={{ game: <bdi /> }}
            />
          </span>
        </p>
      )}
      {!closed && services.length > 0 && (
        /* D4: a quiet row of the service links, under the h1. */
        <nav
          className="home-hero-links"
          aria-label={t("page.gameServices", {
            defaultValue: "{{game}} services",
            game: game.name,
          })}
        >
          <ul>
            {services.map((service) => (
              <li key={service}>
                <Link to={serviceHref(game.slug, service)}>
                  {/* eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union. */}
                  {copy[service].label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div
        className="home-tool"
        ref={tool}
        onFocus={() => {
          focusInTool.current = true;
        }}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (next instanceof Node && !tool.current?.contains(next))
            focusInTool.current = false;
          // A click on the page: the element is still there and enabled,
          // so focus left on purpose. A disabled or replaced element did not.
          const left = event.target;
          if (!next)
            setTimeout(() => {
              if (left.isConnected && !left.matches(":disabled"))
                focusInTool.current = false;
            });
        }}
      >
        <HeroTool
          game={game}
          stage={stage}
          climb={climb}
          view={view}
          boost={boost}
          primary={primary}
          describedBy={stateId}
        />
      </div>
      {closed && (
        // A closed stage's live actions: the keys, favorites and News (as
        // the primary above, once). No hub link (FINAL-r2 §2.1).
        <div className="home-closed-actions">
          <FavoriteButton kind="game" slug={game.slug} gameLabel />
        </div>
      )}
    </>
  );
}

/** The game's tool, live or greyed, and its in-hero aperture. */
function HeroTool({
  boost,
  primary,
  describedBy,
  ...props
}: Omit<GreyedProps, "primary"> & {
  boost: "active" | "paused" | "off";
  primary: GreyedProps["primary"];
}) {
  const module = useTool(props.game.slug);
  const aperture = props.stage.aperturePlacement === "in-hero" && (
    <Aperture
      stage={props.stage}
      name={props.game.name}
      approved={props.game.art_approved}
    />
  );
  if (boost !== "active")
    return (
      <>
        <GreyedTool
          {...props}
          module={module}
          describedBy={describedBy}
          primary={primary}
        />
        {/* A tool that draws its own aperture draws it greyed too (#460). */}
        {!(module?.ownsAperture && module.Greyed) && aperture}
      </>
    );
  const Live = module?.default;
  // §6: boosting active with no tool file, or a failed release read: no
  // tool, and the primary is the game's boosting page.
  if (!Live || (!props.climb && !props.view))
    return (
      <>
        <BoostLink slug={props.game.slug} />
        {aperture}
      </>
    );
  return (
    <>
      <Live {...props} />
      {!(module.ownsAperture && props.climb) && aperture}
    </>
  );
}

/**
 * Asset 7 (owner: "Approve it", 19 November 2026): the Accounts row's
 * picture, an original profile card with no game art or text.
 */

/**
 * R-034: the shared service rows (`catalog/service-rows.tsx`), with one real
 * figure each when the catalog publishes one (a count of 10 or more; hidden
 * otherwise). Boosting shows the 2D emblem pair; Accounts shows its approved
 * picture (asset 7, D7); Shop and News are text.
 */
function HomeServiceRows({
  game,
  services,
  figures,
  copy,
}: {
  game: Game;
  services: ServiceKind[];
  figures: ReturnType<typeof useLiveFigures>;
  copy: ReturnType<typeof serviceCopy>;
}) {
  const { t } = useI18n("home");
  return (
    <section className="home-section" aria-labelledby="home-services">
      <div className="wrap">
        {/* A plain link to every game, visible at every width (the header's
            Games is a menu button). */}
        <div className="home-section-head">
          <h2 id="home-services">
            {t("page.gameServices", {
              defaultValue: "{{game}} services",
              game: game.name,
            })}
          </h2>
          <Link className="standalone-link" to="/games">
            {t("page.allGames", { defaultValue: "All games" })}{" "}
            <Icon name="arrow-right" directional size="sm" />
          </Link>
        </div>
        <ServiceRows
          rows={services.map((service) => {
            // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
            const row = copy[service];
            const count =
              service === "news"
                ? undefined
                : // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
                  countOf(figures?.service_floors?.[service]);
            return {
              service,
              label: row.label,
              line: row.line,
              href: serviceHref(game.slug, service),
              count:
                count != null && row.noun
                  ? { value: count, noun: row.noun }
                  : undefined,
            };
          })}
        />
      </div>
    </section>
  );
}
