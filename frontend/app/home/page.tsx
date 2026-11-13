import type { MouseEvent } from "react";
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

export type HomeData = HomeContent & { catalog?: Listing | null };
type Game = Listing["games"][number];

const order: ServiceKind[] = ["boost", "shop", "accounts", "news"];
const serviceCopy: Record<
  ServiceKind,
  { label: string; icon: IconName; line: (game: string) => string }
> = {
  boost: {
    label: "Boosting",
    icon: "lightning",
    line: () => "Packages or a custom climb.",
  },
  shop: {
    label: "Shop",
    icon: "storefront",
    line: () => "Diamonds and passes.",
  },
  accounts: {
    label: "Accounts",
    icon: "user-square",
    line: () => "Reviewed, fully detailed.",
  },
  news: {
    label: "News",
    icon: "newspaper",
    line: () => "Patch notes and guides.",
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
  const accountsOpen =
    !!lead && services.includes("accounts") && (lead.intake_enabled ?? true);
  const faqs = content.faqs.slice(0, 8);
  // The hero art is the first live game's key art, unless the owner turns
  // hero artwork off in site content.
  const art = content.artwork !== "none" && lead?.asset ? lead : undefined;
  const sell = (
    <Link className="btn" data-variant="secondary" to="/sell/new">
      Sell your account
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
              Boosting, accounts and{" "}
              <span className="home-nowrap">top-ups</span> for{" "}
              {lead ? (
                <>
                  {lead.name}
                  {others.length > 0 && " and more"}
                </>
              ) : (
                "your games"
              )}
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
                    Choose a service
                  </a>
                  {accountsOpen && (
                    <span className="home-sell-wide">{sell}</span>
                  )}
                </div>
                <nav
                  id="home-services"
                  className="home-services"
                  aria-label={`${lead.name} services`}
                  tabIndex={-1}
                >
                  <ul>
                    {services.map((service) => {
                      // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
                      const copy = serviceCopy[service];
                      return (
                        <li key={service}>
                          <Link
                            className="home-service"
                            to={serviceHref(lead.slug, service)}
                          >
                            <Icon name={copy.icon} size="lg" />
                            <span className="home-service-text">
                              <span className="home-service-name">
                                {copy.label}
                              </span>
                              <span className="home-service-line">
                                {copy.line(lead.name)}
                              </span>
                            </span>
                            <Icon
                              name="arrow-right"
                              className="home-service-go"
                            />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
                {others.length > 0 && (
                  <ul className="home-also" aria-label="More live games">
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
                  ? "No games are open yet."
                  : "Games could not load."}{" "}
                <Link className="standalone-link" to="/games">
                  See all games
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
          <h2 id="home-buying">How buying works</h2>
          <ol className="home-steps">
            <li>
              <span className="home-step-number" aria-hidden="true">
                1
              </span>
              <h3>Choose</h3>
              <p>Pick a package, an item, an account or a custom climb.</p>
            </li>
            <li>
              <span className="home-step-number" aria-hidden="true">
                2
              </span>
              <h3>Details</h3>
              <p>Add your game ID and the choices that shape the order.</p>
            </li>
            <li>
              <span className="home-step-number" aria-hidden="true">
                3
              </span>
              <h3>Review</h3>
              <p>See the exact price and terms before anything is charged.</p>
            </li>
            <li>
              <span className="home-step-number" aria-hidden="true">
                4
              </span>
              <h3>Pay</h3>
              <p>Pay from your PLAYORA wallet and follow the order live.</p>
            </li>
          </ol>
          <div className="home-payment" data-register="ledger">
            <p>
              Pay from your PLAYORA wallet. Top up with crypto on
              NOWPayments&rsquo; secure page. Withdrawals are paid in USDT on
              BNB Smart Chain.
            </p>
            <p className="home-payment-links">
              <Link className="standalone-link" to="/terms">
                Payment terms
              </Link>
              <Link className="standalone-link" to="/how-it-works">
                How PLAYORA works
              </Link>
            </p>
          </div>
        </div>
      </section>

      {accountsOpen && (
        <section className="home-section" aria-labelledby="home-sell">
          <div className="wrap home-sell">
            <div>
              <h2 id="home-sell">Sell your {lead.name} account</h2>
              <ol className="home-sell-steps">
                <li>Submit it with screenshots and a skins video.</li>
                <li>Get an offer with the price, timing and fees.</li>
                <li>Get paid when it sells.</li>
              </ol>
              <Link
                className="btn"
                data-variant="primary"
                data-size="lg"
                to="/sell/new"
              >
                Start selling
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
            <h2 id="home-questions">Questions</h2>
            <p>
              <Link className="standalone-link" to="/how-it-works">
                More answers in How it works{" "}
                <Icon name="arrow-right" size="sm" />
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
            More games coming: {later.map((game) => game.name).join(", ")}.{" "}
            <Link className="standalone-link" to="/games">
              See all games
            </Link>
          </p>
        )}
        {content.notice && <p className="wrap home-notice">{content.notice}</p>}
      </section>
    </main>
  );
}
