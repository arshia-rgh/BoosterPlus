import { Link } from "../portal-router";
import { BuyingSteps } from "../site/buying-steps";
import { defaultHome } from "../site/content";
import type { HomeContent } from "../site/model";
import type { Listing } from "../catalog/model";
import { countOf, useLiveFigures } from "../catalog/live-figures";
import { useCatalogFigures } from "../catalog/use-catalog-figures";
import type { ServiceKind } from "../catalog/public-discovery";
import { serviceHref } from "../experience/navigation";
import { rankArtwork } from "../catalog/rank-emblem";
import { accountsPicture, ServiceRows } from "../catalog/service-rows";
import { Disclosure } from "../ui/primitives/disclosure";
import { Icon } from "../ui/icon";
import { HomeFeatured } from "./featured";
import { HomeReviews } from "./reviews";
import { HeroLadder } from "./hero-ladder";
import type { HeroClimb } from "./hero-climb";
import { activeServices, homeGames, type Game } from "./live-games";
import "./home.css";

export type HomeData = HomeContent & {
  catalog?: Listing | null;
  heroClimb?: HeroClimb | null;
};

const serviceCopy: Record<
  ServiceKind,
  { label: string; line: string; noun?: string }
> = {
  boost: {
    label: "Boosting",
    line: "Fixed packages, or a custom climb to the rank you want.",
    noun: "options",
  },
  shop: {
    label: "Shop",
    line: "Diamonds, passes and other in-game items.",
    noun: "items",
  },
  accounts: {
    label: "Accounts",
    line: "Accounts reviewed by our team, or sell yours.",
    noun: "accounts",
  },
  news: { label: "News", line: "Patch notes, updates and guides." },
};

/**
 * Home (BT-05; R-020, R-032 to R-036). Natural section heights, nothing
 * pinned or scroll-linked, no paintings, scenes or canvas: a ladder-led hero,
 * the service rows, How buying works, featured offers, selling, reviews, the
 * questions and one "More games coming" line from catalog data.
 */
export function HomePage({
  loaderData = defaultHome,
}: { loaderData?: HomeData } = {}) {
  const content = loaderData;
  const figures = useLiveFigures(useCatalogFigures());
  const { live, later } = homeGames(content.catalog);
  const lead = live[0];
  const services = lead ? activeServices(lead) : [];
  const accountsOpen =
    !!lead && services.includes("accounts") && (lead.intake_enabled ?? true);
  const faqs = content.faqs.slice(0, 8);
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
            {lead ? (
              <>Rank boosts, diamonds and accounts for {lead.name}.</>
            ) : (
              "Rank boosts, diamonds and accounts."
            )}
          </h1>
          {lead ? (
            <>
              {/* D4: a quiet row of the service links, under the h1. */}
              <nav
                className="home-hero-links"
                aria-label={`${lead.name} services`}
              >
                <ul>
                  {services.map((service) => (
                    <li key={service}>
                      <Link to={serviceHref(lead.slug, service)}>
                        {/* eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union. */}
                        {serviceCopy[service].label}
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
                ? "No games are open yet."
                : "Games could not load."}{" "}
              <Link className="standalone-link" to="/games">
                See all games
              </Link>
            </p>
          )}
        </div>
      </section>

      {lead && (
        <HomeServiceRows game={lead} services={services} figures={figures} />
      )}

      <section className="home-section" aria-labelledby="home-buying">
        <div className="wrap">
          <h2 id="home-buying">How buying works</h2>
          <BuyingSteps />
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

      {lead && <HomeFeatured slug={lead.slug} game={lead.name} />}

      {accountsOpen && (
        <section className="home-section" aria-labelledby="home-sell">
          <div className="wrap home-sell">
            <h2 id="home-sell">Sell your {lead.name} account</h2>
            <ol className="home-sell-steps">
              <li>Submit it with screenshots and a skins video.</li>
              <li>Get an offer with the price, timing and fees.</li>
              <li>Get paid on the terms in your offer.</li>
            </ol>
            <Link className="btn" data-variant="secondary" to="/sell/new">
              Start selling
            </Link>
          </div>
        </section>
      )}

      <HomeReviews gameSlug={lead?.slug ?? null} />

      <section className="home-section" aria-labelledby="home-questions">
        <div className="wrap home-questions">
          <div>
            <h2 id="home-questions">Questions</h2>
            {around && <p className="home-muted">Support answers 24/7</p>}
            <p>
              <Link className="standalone-link" to="/how-it-works">
                More answers in How it works{" "}
                <Icon name="arrow-right" size="sm" />
              </Link>
            </p>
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
}: {
  game: Game;
  services: ServiceKind[];
  figures: ReturnType<typeof useLiveFigures>;
}) {
  const from = rankArtwork(game.slug, "Epic");
  const to = rankArtwork(game.slug, "Legend");
  return (
    <section className="home-section" aria-labelledby="home-services">
      <div className="wrap">
        {/* A plain link to every game, visible at every width (the header's
            Games is a menu button). */}
        <div className="home-section-head">
          <h2 id="home-services">{game.name} services</h2>
          <Link className="standalone-link" to="/games">
            All games <Icon name="arrow-right" size="sm" />
          </Link>
        </div>
        <ServiceRows
          rows={services.map((service) => {
            // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
            const copy = serviceCopy[service];
            const count =
              service === "news"
                ? undefined
                : // eslint-disable-next-line security/detect-object-injection -- service is the closed ServiceKind union.
                  countOf(figures?.service_floors?.[service]);
            return {
              service,
              label: copy.label,
              line: copy.line,
              href: serviceHref(game.slug, service),
              count:
                count != null && copy.noun
                  ? { value: count, noun: copy.noun }
                  : undefined,
              emblems:
                service === "boost" && from && to ? [from, to] : undefined,
              picture: service === "accounts" ? accountsPicture : undefined,
            };
          })}
        />
      </div>
    </section>
  );
}
