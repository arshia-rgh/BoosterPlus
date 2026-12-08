import { useId } from "react";
import { useI18n } from "../i18n/provider";
import { useEvidenceClock } from "./public-metrics";
import { Link } from "../portal-router";
import { type Listing } from "./model";
import { serviceNames, serviceLabel } from "./public-discovery";
import { gameFiguresSchema, type GameFigures } from "./catalog-figures";
import { countOf } from "./live-figures";
import { useResource, type ResourceSeed } from "../orders/resource";
import { Icon } from "../ui/icon";
import { monoFigures } from "../ui/mono-figures";
import { GameThumbnail } from "./game-thumbnail";
import "./public-discovery.css";

type Game = Listing["games"][number];

// One service order everywhere (§1.3 principle 6), as in the header.
const serviceOrder = Object.keys(serviceNames) as (keyof typeof serviceNames)[];
const countNouns = { boost: "options", shop: "items", accounts: "accounts" };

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

/**
 * A live game (R-037): one full-width 120 px row that is the link to its
 * hub, with the name, its services and a real count beside each where the
 * catalog publishes one (10 or more), and an "Open" arrow. A game with a
 * licensed thumbnail (asset 3) shows it at 160 × 90 before its name; any
 * other game's name stands alone.
 */
function GameRow({
  game,
  intent,
  headingLevel,
  seed,
}: {
  game: Game;
  intent: string;
  headingLevel: 2 | 3;
  /** The figures read by the `/games` loader (round 7, CLS). */
  seed?: (ResourceSeed<GameFigures> & { at: number }) | undefined;
}) {
  const { t, formatNumber } = useI18n("catalog");
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const read = useResource(
    `/catalog/games/${encodeURIComponent(game.slug)}/figures`,
    gameFiguresSchema,
    seed,
  ).data;
  const figures = useFreshFigures(read, seed?.at);
  const offered = offeredServices(game);
  return (
    <Link
      className="game-row"
      to={`/games/${game.slug}${intent}`}
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- its replacement, React's <ViewTransition>, is not in stable React 19.2; switch when it ships
      viewTransition
    >
      <GameThumbnail slug={game.slug} />
      <span className="game-row-text">
        <Heading className="game-row-name">{game.name}</Heading>
        {offered.length > 0 && (
          <span className="game-row-services">
            {offered.map((item) => {
              const count =
                item.state === "active" && item.service !== "news"
                  ? countOf(figures?.service_floors?.[item.service])
                  : undefined;
              return (
                <span key={item.service}>
                  {item.state === "paused"
                    ? t("gameCards.servicePaused", {
                        defaultValue: "{{service}} · paused",
                        service: serviceLabel(item.service, t),
                      })
                    : serviceLabel(item.service, t)}
                  {count != null && item.service !== "news" && (
                    <span className="game-row-count">
                      {/* Mono figures only: the subset font (R-035). */}{" "}
                      {monoFigures(
                        t(`public.countFloor.${item.service}`, {
                          defaultValue: `{{amount}}+ ${countNouns[item.service]}`,
                          amount: formatNumber(count),
                        }),
                      )}
                    </span>
                  )}
                </span>
              );
            })}
          </span>
        )}
      </span>
      <span className="game-row-open">
        {t("gameCards.open", { defaultValue: "Open" })}{" "}
        <Icon name="arrow-right" size="sm" directional />
      </span>
    </Link>
  );
}

/**
 * Round 8 (F7, STATS234): stale figures show nothing. The evidence clock is
 * 0 while the server renders and the page hydrates; then "now" is the
 * server's read time, so both render the same counts. After that the clock
 * moves at the deadline and the counts go once `stale_at` passes.
 */
function useFreshFigures(
  figures: GameFigures | null,
  readAt: number | undefined,
) {
  const clock = useEvidenceClock([figures?.stale_at ?? ""]);
  const now = clock === 0 ? (readAt ?? 0) : clock;
  return figures && now > 0 && Date.parse(figures.stale_at) > now
    ? figures
    : null;
}

export default function GameCards({
  games,
  intent = "",
  headingLevel = 3,
  figures,
}: {
  games: Listing["games"];
  intent?: string;
  headingLevel?: 2 | 3;
  figures?:
    Record<string, ResourceSeed<GameFigures> & { at: number }> | undefined;
}) {
  // Preserve the catalog's order within each availability group without
  // mutating shared loader data.
  const live = games.filter(gameAvailable);
  const later = games.filter((game) => !gameAvailable(game));
  const { t } = useI18n("catalog");
  const laterTitle = useId();
  const LaterHeading = headingLevel === 2 ? "h2" : "h3";
  return (
    <>
      {live.length > 0 && (
        <ul
          className="game-rows"
          aria-label={t("gameCards.liveGames", { defaultValue: "Live games" })}
        >
          {live.map((game) => (
            <li key={game.id}>
              <GameRow
                game={game}
                intent={intent}
                headingLevel={headingLevel}
                seed={figures?.[game.slug]}
              />
            </li>
          ))}
        </ul>
      )}
      {later.length > 0 && (
        // R-037: games still to come are a plain list, not cards.
        <section className="game-later" aria-labelledby={laterTitle}>
          <LaterHeading id={laterTitle} className="game-later-label">
            {t("gameState.notOpenHeading", { defaultValue: "Not open yet" })}
          </LaterHeading>
          <ul className="game-later-list">
            {later.map((game) => (
              <li key={game.id}>
                {game.paused
                  ? t("gameCards.gamePaused", {
                      defaultValue: "{{game}} · paused",
                      game: game.name,
                    })
                  : game.name}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
