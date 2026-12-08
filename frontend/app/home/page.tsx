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
import { HeroLadder } from "./hero-ladder";
import type { HeroClimb } from "./hero-climb";
import { activeServices, gameGroups, type Game } from "../catalog/game-state";
import { GameLine } from "../catalog/game-line";
import "./home.css";

export type HomeData = HomeContent & {
  catalog?: Listing | null;
  heroClimb?: HeroClimb | null;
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

// Card #372: each game's hero sentence is written for that game ("diamonds" is
// Mobile Legends only). A game without one gets the neutral sentence.
const heroSentences = new Map<string, [string, string]>([
  [
    "mobile-legends",
    [
      "mobileLegends",
      "Rank boosts, diamonds and accounts for <game>{{game}}</game>.",
    ],
  ],
  ["dota-2", ["dota2", "MMR boosts and accounts for <game>{{game}}</game>."]],
  [
    "league-of-legends",
    ["leagueOfLegends", "Rank boosts and accounts for <game>{{game}}</game>."],
  ],
  [
    "valorant",
    ["valorant", "Rank boosts and accounts for <game>{{game}}</game>."],
  ],
  [
    "wild-rift",
    ["wildRift", "Rank boosts and accounts for <game>{{game}}</game>."],
  ],
  [
    "world-of-warcraft",
    [
      "worldOfWarcraft",
      "Raid, dungeon and leveling boosts for <game>{{game}}</game>.",
    ],
  ],
]);

/** The h1's catalog key and English default for the lead game. */
const headline = (slug?: string): [string, string] => {
  if (!slug)
    return ["page.headlineGames", "Boosts, in-game items and accounts."];
  const sentence = heroSentences.get(slug);
  return sentence
    ? [`page.heroSentence.${sentence[0]}`, sentence[1]]
    : [
        "page.headlineGame",
        "Boosts, in-game items and accounts for <game>{{game}}</game>.",
      ];
};

/**
 * Home (BT-05; R-020, R-032 to R-036). Natural section heights, nothing
 * pinned or scroll-linked, no paintings, scenes or canvas: a ladder-led hero,
 * the service rows, How buying works, featured offers, selling, reviews, the
 * questions and one "Not open yet" line from catalog data.
 */
export function HomePage({
  loaderData = defaultHome,
}: { loaderData?: HomeData } = {}) {
  const { t, i18n, locale } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const copy = serviceCopy(t, catalogT);
  const content = loaderData;
  const figures = useLiveFigures(useCatalogFigures());
  const { open, paused, notOpen } = gameGroups(content.catalog);
  const lead = open[0];
  const services = lead ? activeServices(lead) : [];
  const title = headline(lead?.slug);
  const accountsOpen =
    !!lead && services.includes("accounts") && (lead.intake_enabled ?? true);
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
  const faqs = content.faqs.slice(0, 8).map((faq, index) => {
    const key = faqKeys.at(index);
    return defaultContent && key
      ? {
          question: t(`page.defaultFaq.${key}.question`, {
            defaultValue: faq.question,
          }),
          answer: t(`page.defaultFaq.${key}.answer`, {
            defaultValue: faq.answer,
          }),
        }
      : faq;
  });
  const climb =
    lead && services.includes("boost") && content.heroClimb?.slug === lead.slug
      ? content.heroClimb
      : undefined;
  // R-036: the 24/7 line only when the published site content says so.
  const around = /24\s*\/\s*7/.test(content.support_hours);
  return (
    <main id="main" className="home-page" data-register="world">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="wrap">
          {/* D6. No entrance animation: the h1 is the first paint (R-033). */}
          <h1 id="home-title" className="display home-title">
            <Trans
              i18n={i18n}
              t={t}
              i18nKey={title[0]}
              defaults={title[1]}
              values={{
                // The game name never splits across headline lines.
                game:
                  locale === "en"
                    ? lead?.name
                    : lead?.name.replaceAll(" ", "\u00a0"),
              }}
              components={{ game: <bdi /> }}
            />
          </h1>
          {lead ? (
            <>
              {/* D4: a quiet row of the service links, under the h1. */}
              <nav
                className="home-hero-links"
                aria-label={t("page.gameServices", {
                  defaultValue: "{{game}} services",
                  game: lead.name,
                })}
              >
                <ul>
                  {services.map((service) => (
                    <li key={service}>
                      <Link to={serviceHref(lead.slug, service)}>
                        {/* eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union. */}
                        {copy[service].label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              {climb && <HeroLadder climb={climb} />}
            </>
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
      </section>

      {lead && (
        <HomeServiceRows
          game={lead}
          services={services}
          figures={figures}
          copy={copy}
        />
      )}

      <section className="home-section" aria-labelledby="home-buying">
        <div className="wrap">
          <h2 id="home-buying">
            {t("page.howBuyingWorks", { defaultValue: "How buying works" })}
          </h2>
          <BuyingSteps />
          <div className="home-payment" data-register="ledger">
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

      {lead && <HomeFeatured slug={lead.slug} game={lead.name} />}

      {accountsOpen && (
        <section className="home-section" aria-labelledby="home-sell">
          <div className="wrap home-sell">
            <h2 id="home-sell">
              {t("page.sellGameAccount", {
                defaultValue: "Sell your {{game}} account",
                game: lead.name,
              })}
            </h2>
            <ol className="home-sell-steps">
              <li>
                {t("page.submitItWithScreenshotsAndASkins", {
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

      <HomeReviews gameSlug={lead?.slug ?? null} />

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
        {(notOpen.length > 0 || paused.length > 0) && (
          // Card #370: not-open games, then paused ones on their own muted
          // line, never as "not open"; the link to all games on its own line.
          <div className="wrap home-later">
            {notOpen.length > 0 && (
              <p>
                <GameLine
                  i18nKey="gameState.notOpenGames"
                  defaults="<label>Not open yet:</label> {{games}}."
                  games={notOpen}
                />
              </p>
            )}
            {paused.length > 0 && (
              <p>
                <GameLine
                  i18nKey="gameState.pausedGames"
                  defaults="<label>Paused:</label> {{games}}."
                  games={paused}
                />
              </p>
            )}
            <p>
              <Link className="standalone-link" to="/games">
                {t("page.seeAllGames", { defaultValue: "See all games" })}
              </Link>
            </p>
          </div>
        )}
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
    </main>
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
