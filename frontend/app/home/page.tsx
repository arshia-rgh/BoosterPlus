import { useI18n } from "../i18n/provider";
import type { MouseEvent } from "react";
import { Trans } from "react-i18next";
import { Link } from "../portal-router";
import { defaultHome } from "../site/content";
import type { HomeContent } from "../site/model";
import { defaultHeroLayout, type Listing } from "../catalog/model";
import { builtInGame, cardArtwork } from "../catalog/artwork";
import { GameArtSources } from "../catalog/artwork-sources";
import { CatalogSnapshot, HeroFigures } from "../catalog/catalog-snapshot";
import { useLiveFigures } from "../catalog/live-figures";
import { useCatalogFigures } from "../catalog/use-catalog-figures";
import type { ServiceKind } from "../catalog/public-discovery";
import { serviceHref } from "../experience/navigation";
import { Aperture } from "../ui/primitives/aperture";
import { Disclosure } from "../ui/primitives/disclosure";
import { Icon, type IconName } from "../ui/icon";
import { HomeFeatured } from "./featured";
import { HomeReviews } from "./reviews";
import "../catalog/artwork-framing.css";
import "./home.css";
// The accounts service scene for "Sell your account" (04 §2.5), shown from
// 1024 only; lazy, so phones never download it.
import sellScene from "./scenes/accounts-v1-800.webp";
import sellSceneSmall from "./scenes/accounts-v1-480.webp";

export type HomeData = HomeContent & {
  catalog?: Listing | null;
  defaultContent?: boolean;
};
type Game = Listing["games"][number];

const order: ServiceKind[] = ["boost", "shop", "accounts", "news"];
const serviceCopy: Record<
  ServiceKind,
  { label: string; icon: IconName; line: string }
> = {
  boost: {
    label: "Boosting",
    icon: "lightning",
    line: "Fixed packages, or a custom climb to the rank you want.",
  },
  shop: {
    label: "Shop",
    icon: "storefront",
    line: "Diamonds, passes and other in-game items.",
  },
  accounts: {
    label: "Accounts",
    icon: "user-square",
    line: "Accounts reviewed by our team, or sell yours.",
  },
  news: {
    label: "News",
    icon: "newspaper",
    line: "Patch notes, updates and guides.",
  },
};

function activeServices(game: Game): ServiceKind[] {
  const capabilities = game.capabilities ?? [
    { service: "boost" as const, state: "active" as const },
  ];
  return order.filter((service) =>
    capabilities.some(
      (item) => item.service === service && item.state === "active",
    ),
  );
}

function isLive(game: Game) {
  return (
    game.published &&
    !game.archived &&
    !game.paused &&
    activeServices(game).length > 0
  );
}

/** "Choose a service" moves focus to the service links (04 §2.2). */
function chooseService(event: MouseEvent<HTMLAnchorElement>) {
  const target = document.getElementById("home-services");
  if (!target) return;
  event.preventDefault();
  const reduced =
    document.documentElement.dataset.motion === "reduce" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.focus({ preventScroll: true });
  target.scrollIntoView({
    behavior: reduced ? "instant" : "smooth",
    block: "start",
  });
}

/**
 * Home (04 §2, DESIGN §7.4): reach the right service for the live game in
 * one tap. The h1 names the category and the live game; the aperture shows
 * that game's key art; games still to come share one line (D9). World
 * register; art only inside apertures.
 */
export function HomePage({
  loaderData = defaultHome,
}: { loaderData?: HomeData } = {}) {
  const { t, i18n, locale } = useI18n("home");
  const content = loaderData;
  const figures = useLiveFigures(useCatalogFigures());
  // Published customer activity earns the numbers band (STATS234).
  const band = figures?.activity != null;
  const published = (content.catalog?.games ?? []).filter(
    (game) => game.published && !game.archived,
  );
  const live = published.filter(isLive);
  // D9: placeholder games (no service yet) share one line; a paused live
  // game is not "coming", so it is not listed there.
  const later = published.filter(
    (game) => !game.paused && activeServices(game).length === 0,
  );
  const lead = live[0];
  const others = live.slice(1);
  const services = lead ? activeServices(lead) : [];
  const mobileLegends = lead?.slug === "mobile-legends";
  const fullMobileLegends =
    mobileLegends &&
    services.includes("boost") &&
    services.includes("shop") &&
    services.includes("accounts");
  const accountsOpen =
    !!lead && services.includes("accounts") && (lead.intake_enabled ?? true);
  const defaultContent =
    content === defaultHome || content.defaultContent === true;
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
  // The hero art is the first live game's key art, unless the owner turns
  // hero artwork off in site content.
  const art = content.artwork !== "none" && lead?.asset ? lead : undefined;
  const sell = (
    <Link className="btn" data-variant="secondary" to="/sell/new">
      {t("page.sellYourAccount", { defaultValue: "Sell your account" })}
    </Link>
  );
  return (
    <main id="main" className="home-page" data-register="world">
      <section
        className="home-hero"
        aria-labelledby="home-title"
        data-art={art ? undefined : "none"}
      >
        <div className="wrap home-hero-grid">
          {art && (
            <Aperture
              className="home-hero-art"
              size="hero"
              src={art.asset}
              sources={
                builtInGame(art.asset) ? (
                  <GameArtSources source={art.asset} variant="hero" />
                ) : undefined
              }
              alt=""
              width={1536}
              height={864}
              priority
              framing={art.hero_layout ?? defaultHeroLayout}
              transitionName={`game-${art.slug}`}
            />
          )}
          <div className="home-hero-text">
            <h1 id="home-title" className="display">
              <Trans
                i18n={i18n}
                t={t}
                i18nKey={
                  !lead
                    ? "page.headlineGames"
                    : fullMobileLegends
                      ? "page.headlineGame"
                      : "page.headlineServices"
                }
                defaults={
                  !lead
                    ? "Rank boosts, diamonds and accounts."
                    : fullMobileLegends
                      ? "Rank boosts, diamonds and accounts for <game>{{game}}</game>."
                      : "Services for <game>{{game}}</game>"
                }
                values={{ game: lead?.name }}
                components={{ game: <bdi /> }}
              />
            </h1>
            <HeroFigures figures={band ? null : figures} />
            {lead ? (
              <>
                <div className="home-hero-actions">
                  <a
                    className="btn home-choose"
                    data-variant="primary"
                    href="#home-services"
                    onClick={chooseService}
                  >
                    {t("page.chooseAService", {
                      defaultValue: "Choose a service",
                    })}
                  </a>
                  {accountsOpen && (
                    <span className="home-sell-wide">{sell}</span>
                  )}
                </div>
                <nav
                  id="home-services"
                  className="home-services"
                  aria-label={t("page.gameServices", {
                    game: lead.name,
                    defaultValue: "{{game}} services",
                  })}
                  tabIndex={-1}
                >
                  <ul>
                    {services.map((service) => {
                      // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
                      const copy = serviceCopy[service];
                      const description =
                        service === "accounts" && !accountsOpen
                          ? t("page.serviceDescriptions.accountsBuyOnly", {
                              defaultValue: "Accounts reviewed by our team.",
                            })
                          : service === "shop" && !mobileLegends
                            ? t("page.serviceDescriptions.shopOtherGame", {
                                defaultValue: "Browse items for this game.",
                              })
                            : t(`page.serviceDescriptions.${service}`, {
                                defaultValue: copy.line,
                              });
                      return (
                        <li key={service}>
                          <Link
                            className="home-service"
                            to={serviceHref(lead.slug, service)}
                          >
                            <Icon name={copy.icon} size="lg" />
                            <span className="home-service-text">
                              <span className="home-service-name">
                                {t(`page.serviceLabels.${service}`, {
                                  defaultValue: copy.label,
                                })}
                              </span>
                              <span className="home-service-line">
                                {description}
                              </span>
                            </span>
                            <Icon
                              name="arrow-right"
                              directional
                              className="home-service-go"
                            />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
                {others.length > 0 && (
                  <ul
                    className="home-also"
                    aria-label={t("page.moreLiveGames", {
                      defaultValue: "More live games",
                    })}
                  >
                    {others.map((game) => (
                      <li key={game.id}>
                        <Link
                          className="home-also-link"
                          to={`/games/${game.slug}`}
                          viewTransition
                        >
                          {game.asset ? (
                            <Aperture
                              size="thumb"
                              src={cardArtwork(game.asset)}
                              width={48}
                              height={48}
                              framing={game.hero_layout ?? defaultHeroLayout}
                              transitionName={`game-${game.slug}`}
                            />
                          ) : null}
                          <span>{game.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {accountsOpen && <div className="home-sell-narrow">{sell}</div>}
              </>
            ) : (
              <p className="home-empty">
                {content.catalog
                  ? t("page.noGames", {
                      defaultValue: "No games are open yet.",
                    })
                  : t("page.gamesFailed", {
                      defaultValue: "Games could not load.",
                    })}{" "}
                <Link className="standalone-link" to="/games">
                  {t("page.seeAllGames", { defaultValue: "See all games" })}
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>

      {figures && band && <CatalogSnapshot figures={figures} />}

      {lead && <HomeFeatured slug={lead.slug} game={lead.name} />}

      {/* 04 §2.1: "How buying works" is always shown. */}
      <section className="home-section" aria-labelledby="home-buying">
        <div className="wrap">
          <h2 id="home-buying">
            {t("page.howBuyingWorks", { defaultValue: "How buying works" })}
          </h2>
          <ol className="home-steps">
            <li>
              <span className="home-step-number" aria-hidden="true">
                1
              </span>
              <h3>{t("page.choose", { defaultValue: "Choose" })}</h3>
              <p>
                {t("page.pickAPackageAnItemAnAccount", {
                  defaultValue:
                    "Pick a package, an item, an account or a custom climb.",
                })}
              </p>
            </li>
            <li>
              <span className="home-step-number" aria-hidden="true">
                2
              </span>
              <h3>{t("page.details", { defaultValue: "Details" })}</h3>
              <p>
                {t("page.addYourGameIDAndTheChoices", {
                  defaultValue:
                    "Enter your game ID and choose your order options.",
                })}
              </p>
            </li>
            <li>
              <span className="home-step-number" aria-hidden="true">
                3
              </span>
              <h3>{t("page.review", { defaultValue: "Review" })}</h3>
              <p>
                {t("page.seeTheExactPriceAndTermsBefore", {
                  defaultValue:
                    "See the exact price and terms before anything is charged.",
                })}
              </p>
            </li>
            <li>
              <span className="home-step-number" aria-hidden="true">
                4
              </span>
              <h3>{t("page.pay", { defaultValue: "Pay" })}</h3>
              <p>
                {t("page.payFromYourPLAYORAWalletAndFollow", {
                  defaultValue:
                    "Pay from your PLAYORA wallet and follow the order live.",
                })}
              </p>
            </li>
          </ol>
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

      {accountsOpen && (
        <section className="home-section" aria-labelledby="home-sell">
          <div className="wrap home-sell">
            <div>
              <h2 id="home-sell">
                {t("page.sellGameAccount", {
                  game: lead.name,
                  defaultValue: "Sell your {{game}} account",
                })}
              </h2>
              <ol className="home-sell-steps">
                <li>
                  {t("page.submitItWithScreenshotsAndASkins", {
                    defaultValue:
                      "Submit it with screenshots and a skins video.",
                  })}
                </li>
                <li>
                  {t("page.getAnOfferWithThePriceTiming", {
                    defaultValue:
                      "Get an offer with the price, timing and fees.",
                  })}
                </li>
                <li>
                  {t("page.getPaidWhenItSells", {
                    defaultValue: "Get paid on the terms in your offer.",
                  })}
                </li>
              </ol>
              <Link
                className="btn"
                data-variant="primary"
                data-size="lg"
                to="/sell/new"
              >
                {t("page.startSelling", { defaultValue: "Start selling" })}
              </Link>
            </div>
            <Aperture
              className="home-sell-art"
              size="card"
              src={sellScene}
              sources={
                <source
                  type="image/webp"
                  srcSet={`${sellSceneSmall} 480w, ${sellScene} 800w`}
                  sizes="(min-width: 1280px) 600px, 50vw"
                />
              }
              width={1200}
              height={750}
            />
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
            <p>
              <Link className="standalone-link" to="/how-it-works">
                {t("page.moreAnswers", {
                  defaultValue: "More answers in How it works",
                })}{" "}
                <Icon name="arrow-right" directional size="sm" />
              </Link>
            </p>
            {content.support_hours && (
              <p className="home-muted">{content.support_hours}</p>
            )}
          </div>
          <div>
            {faqs.map((faq) => (
              <Disclosure
                key={faq.question}
                summary={faq.question}
                headingLevel={3}
              >
                <p>{faq.answer}</p>
              </Disclosure>
            ))}
          </div>
        </div>
        {later.length > 0 && (
          <p className="wrap home-later">
            {t("page.moreGames", {
              games: new Intl.ListFormat(locale, { type: "unit" }).format(
                later.map((game) => game.name),
              ),
              defaultValue: "More games coming: {{games}}.",
            })}{" "}
            <Link className="standalone-link" to="/games">
              {t("page.seeAllGames", { defaultValue: "See all games" })}
            </Link>
          </p>
        )}
        {content.notice && (
          <p className="wrap home-notice">
            {defaultContent
              ? t("page.defaultNotice", { defaultValue: content.notice })
              : content.notice}
          </p>
        )}
      </section>
    </main>
  );
}
