import { useCallback } from "react";
import { Link } from "../portal-router";
import { defaultHome } from "../site/content";
import type { HomeContent } from "../site/model";
import type { Listing } from "../catalog/model";
import GameCards from "../catalog/game-cards";
import { CatalogSnapshot, HeroFigures } from "../catalog/catalog-snapshot";
import { useLiveFigures } from "../catalog/live-figures";
import { useCatalogFigures } from "../catalog/use-catalog-figures";
import { useMotionPreference, useSectionReveals } from "./motion";
import { ServiceExplorer } from "./service-explorer";
import ReviewCarousel from "./review-carousel";
import { LoadingImage } from "../ui/loading-image";
import horizonLarge from "./artwork/horizon-1800.webp";
import horizonSmall from "./artwork/horizon-960.webp";
import "./home.css";
// Content-hashed copies of public/artwork/ascension-*.jpg (immutable caching).
import heroLarge from "../ui/artwork/ascension-1536.jpg";
import heroSmall from "../ui/artwork/ascension-768.jpg";

export type HomeData = HomeContent & { catalog?: Listing | null };
export function HomePage({
  loaderData = defaultHome,
}: { loaderData?: HomeData } = {}) {
  const content = loaderData;
  const preference = useMotionPreference();
  const enabled = preference === "system-full";
  const root = useSectionReveals(enabled);
  const figures = useLiveFigures(useCatalogFigures());
  // Published customer activity earns the numbers band; it then replaces the line.
  const band = figures?.activity != null;
  const catalog = content.catalog;
  const chooseGame = useCallback(() => {
    const target = document.getElementById("game-selection-title");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({
      behavior: enabled ? "smooth" : "instant",
      block: "start",
    });
  }, [enabled]);
  return (
    <main
      ref={root}
      id="main"
      className="plus-home discovery-home"
      data-motion={enabled ? "full" : "reduced"}
    >
      <section className="ascend-hero" aria-labelledby="hero-title">
        {content.artwork === "ascension" && (
          <picture className="hero-art">
            <source media="(max-width: 700px)" srcSet={heroSmall} />
            <img
              src={heroLarge}
              width="1536"
              height="1024"
              alt=""
              fetchPriority="high"
            />
          </picture>
        )}
        <div className="hero-veil" aria-hidden="true" />
        <div className="hero-content">
          <p className="home-kicker">MANY WORLDS. ONE PLAYORA.</p>
          <h1 id="hero-title">
            {content.headline}
            <br />
            <em>{content.accent}</em>
          </h1>
          <p className="hero-description">{content.description}</p>
          <HeroFigures figures={band ? null : figures} />
          <p className="hero-scroll">
            Scroll to explore <span aria-hidden="true">↓</span>
          </p>
        </div>
      </section>
      {figures && band && <CatalogSnapshot figures={figures} />}
      <ServiceExplorer content={content} chooseGame={chooseGame} />
      <ReviewCarousel />
      <section
        className="home-content-width home-faq"
        aria-labelledby="faq-title"
      >
        <div>
          <p className="home-kicker">A LITTLE CLARITY</p>
          <h2 id="faq-title">Before you jump in.</h2>
          <p>Have a different question?</p>
          <Link className="home-text-link" to="/support">
            Talk to our team ↗
          </Link>
          {content.support_hours && <p>{content.support_hours}</p>}
        </div>
        <div>
          {content.faqs.map((faq, index) => (
            <details key={index}>
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section
        id="game-selection"
        className="home-content-width game-destination"
        aria-labelledby="game-selection-title"
      >
        <div className="home-section-heading">
          <div>
            <p className="home-kicker">CHOOSE YOUR WORLD</p>
            <h2 id="game-selection-title" tabIndex={-1}>
              Every game.
              <br />
              <em>A new possibility.</em>
            </h2>
          </div>
          <p>
            Pick your game to see what’s available.
            <br />
            Services vary by game.
          </p>
        </div>
        {catalog ? (
          catalog.games.length ? (
            <GameCards games={catalog.games} />
          ) : (
            <div className="discovery-empty">
              <h3>No published games yet</h3>
              <p>
                Games will appear here when their services are ready. Our team
                can help with questions.
              </p>
              <Link to="/support">Contact support</Link>
            </div>
          )
        ) : (
          <div className="discovery-empty">
            <h3>We couldn’t load the games</h3>
            <p>
              Try the game directory again. No order or payment has been
              created.
            </p>
            <Link className="button" to="/games">
              Try the game directory
            </Link>
          </div>
        )}
        {catalog?.next && (
          <Link
            className="home-text-link"
            to={`/games?after=${encodeURIComponent(catalog.next)}`}
          >
            More published games ↗
          </Link>
        )}
        {content.notice && (
          <p className="home-catalog-notice">{content.notice}</p>
        )}
      </section>
      <div className="home-horizon" aria-hidden="true">
        <LoadingImage
          sources={<source media="(max-width: 960px)" srcSet={horizonSmall} />}
          src={horizonLarge}
          alt=""
          width={1800}
          height={600}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
        />
      </div>
    </main>
  );
}
