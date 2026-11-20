import { useI18n } from "../i18n/provider";
import { builtInGame, cardArtwork } from "./artwork";
import { GameArtSources } from "./artwork-sources";
import { Link } from "../portal-router";
import { defaultHeroLayout, type Listing } from "./model";
import { serviceNames, serviceLabel } from "./public-discovery";
import { serviceHref } from "../experience/navigation";
import "./artwork-framing.css";
import "./public-discovery.css";
import { Aperture } from "../ui/primitives/aperture";

type Game = Listing["games"][number];

// One service order everywhere (§1.3 principle 6), as in the header.
const serviceOrder = Object.keys(serviceNames) as (keyof typeof serviceNames)[];

function offeredServices(game: Game) {
  return (
    game.capabilities ?? [
      {
        service: "boost" as const,
        state: "active" as const,
        description: "",
        reason: "",
      },
    ]
  )
    .filter((item) => item.state !== "off")
    .sort(
      (a, b) =>
        serviceOrder.indexOf(a.service) - serviceOrder.indexOf(b.service),
    );
}

function gameAvailable(game: Game) {
  return (
    !game.paused &&
    offeredServices(game).some((item) => item.state === "active")
  );
}

function GameCard({
  game,
  intent,
  headingLevel,
  serviceLinks,
}: {
  game: Game;
  intent: string;
  headingLevel: 2 | 3;
  serviceLinks: boolean;
}) {
  const { t } = useI18n("catalog");
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const framing = game.hero_layout ?? defaultHeroLayout;
  const offered = offeredServices(game);
  const paused = !gameAvailable(game);
  const identity = (
    <div className="game-card-identity">
      <Heading>
        {paused ? (
          game.name
        ) : (
          <Link
            className="game-card-link"
            to={`/games/${game.slug}${intent}`}
            viewTransition
          >
            {game.name}
          </Link>
        )}
      </Heading>
      {offered.length > 0 &&
        (serviceLinks && !paused ? (
          // Home (owner, 12 Nov 2026): each open service is one tap away.
          <ul
            className="game-service-links"
            aria-label={t("gameCards.servicesFor", {
              defaultValue: "Services for {{game}}",
              game: game.name,
            })}
          >
            {offered.map((item) => (
              <li key={item.service}>
                {item.state === "active" ? (
                  <Link
                    className="standalone-link"
                    to={serviceHref(game.slug, item.service)}
                  >
                    {serviceLabel(item.service, t)}
                  </Link>
                ) : (
                  <span>
                    {t("gameCards.servicePaused", {
                      defaultValue: "{{service}} · paused",
                      service: serviceLabel(item.service, t),
                    })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="game-capabilities">
            {offered.map((item) => (
              <span key={item.service}>
                {item.state === "paused"
                  ? t("gameCards.servicePaused", {
                      defaultValue: "{{service}} · paused",
                      service: serviceLabel(item.service, t),
                    })
                  : serviceLabel(item.service, t)}
              </span>
            ))}
          </p>
        ))}
    </div>
  );
  // The whole card is one link through the title (DESIGN §6.7); unavailable
  // games are not links.
  return (
    <article className="discovery-game-card" data-paused={paused || undefined}>
      {game.asset ? (
        <Aperture
          size="card"
          src={cardArtwork(game.asset)}
          sources={
            builtInGame(game.asset) ? (
              <GameArtSources source={game.asset} variant="card" />
            ) : undefined
          }
          width={640}
          height={400}
          framing={framing}
          transitionName={paused ? undefined : `game-${game.slug}`}
        />
      ) : (
        <span className="game-card-initial" aria-hidden="true">
          {game.name.slice(0, 1)}
        </span>
      )}
      {identity}
    </article>
  );
}
export default function GameCards({
  games,
  intent = "",
  headingLevel = 3,
  serviceLinks = false,
}: {
  games: Listing["games"];
  intent?: string;
  headingLevel?: 2 | 3;
  /** Show each live game's open services as direct links (home). */
  serviceLinks?: boolean;
}) {
  const { t } = useI18n("catalog");
  // Preserve the catalog's order within each availability group without
  // mutating shared loader data used by the homepage and game directory.
  const orderedGames = [...games].sort(
    (a, b) => Number(gameAvailable(b)) - Number(gameAvailable(a)),
  );
  const live = orderedGames.filter(gameAvailable);
  const later = orderedGames.filter((game) => !gameAvailable(game));
  return (
    <>
      <div className="discovery-game-grid">
        {live.map((game) => (
          <GameCard
            key={game.id + game.asset}
            game={game}
            intent={intent}
            headingLevel={headingLevel}
            serviceLinks={serviceLinks}
          />
        ))}
      </div>
      {later.length > 0 && (
        <div className="discovery-later">
          {headingLevel === 2 ? (
            <h2 className="discovery-later-label">
              {t("gameCards.comingLater", { defaultValue: "Coming later" })}
            </h2>
          ) : (
            <p className="discovery-later-label">
              {t("gameCards.comingLater", { defaultValue: "Coming later" })}
            </p>
          )}
          <div className="discovery-later-grid">
            {later.map((game) => (
              <GameCard
                key={game.id + game.asset}
                game={game}
                intent={intent}
                headingLevel={3}
                serviceLinks={false}
              />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
