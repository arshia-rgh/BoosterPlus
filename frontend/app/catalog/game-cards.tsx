import { useId } from "react";
import { useI18n } from "../i18n/provider";
import { useEvidenceClock } from "./public-metrics";
import { Link } from "../portal-router";
import { type Listing } from "./model";
import { serviceNames, serviceLabel } from "./public-discovery";
import { gameFiguresSchema, type GameFigures } from "./catalog-figures";
import { countOf } from "./live-figures";
import { useResource, type ResourceSeed } from "../orders/resource";
import { tabularFigures } from "../ui/tabular-figures";
import { serviceHref } from "../experience/navigation";
import { gameGroups, gameState } from "./game-state";
import { rowPicture } from "./page-pictures";
import { BoardPicture } from "./board-picture";
import { StatePill } from "./game-band";

type Game = Listing["games"][number];

// One service order everywhere (§1.3 principle 6), as in the header.
const serviceOrder = Object.keys(serviceNames) as (keyof typeof serviceNames)[];
const countNouns = { boost: "options", shop: "items", accounts: "accounts" };

function offeredServices(game: Game) {
  return (game.capabilities ?? [])
    .filter((item) => item.state !== "off")
    .sort(
      (a, b) =>
        serviceOrder.indexOf(a.service) - serviceOrder.indexOf(b.service),
    );
}

function ServiceName({
  item,
}: {
  item: ReturnType<typeof offeredServices>[number];
}) {
  const { t } = useI18n("catalog");
  return item.state === "paused"
    ? t("gameCards.servicePaused", {
        defaultValue: "{{service}} · paused",
        service: serviceLabel(item.service, t),
      })
    : serviceLabel(item.service, t);
}

/**
 * A game row (canvas Games): its 16:9 picture, square, name and state, then
 * a chip per offered service with the real count where the catalog
 * publishes one (10 or more), and "Open". A game that is not open or is
 * paused has a greyed picture and its state line instead of chips.
 */
type RowProps = {
  game: Game;
  intent: string;
  headingLevel: 2 | 3;
  /** The first row: its picture is above the fold on phones. */
  first?: boolean;
};

/** A live game's row with its counts; only live games read figures. */
function LiveGameRow({
  seed,
  ...props
}: RowProps & {
  /** The figures read by the `/games` loader (round 7, CLS). */
  seed?: (ResourceSeed<GameFigures> & { at: number }) | undefined;
}) {
  const read = useResource(
    `/catalog/games/${encodeURIComponent(props.game.slug)}/figures`,
    gameFiguresSchema,
    seed,
  ).data;
  return <GameRow {...props} figures={useFreshFigures(read, seed?.at)} />;
}

function GameRow({
  game,
  intent,
  headingLevel,
  first,
  figures,
}: RowProps & { figures: GameFigures | null }) {
  const { t, formatNumber } = useI18n("catalog");
  const Heading = headingLevel === 2 ? "h3" : "h4";
  const state = gameState(game);
  const live = state === "several" || state === "one";
  const offered = offeredServices(game);
  const sales = offered.filter((item) => item.service !== "news");
  const picture = rowPicture(game.slug, game.art_approved);
  return (
    <div
      className="game-box game-row"
      data-game={game.slug}
      data-closed={!live || undefined}
    >
      <span className="game-row-art" aria-hidden="true">
        {picture && (
          <BoardPicture
            sources={picture}
            sizes="(min-width: 768px) 220px, 100vw"
            width={640}
            height={360}
            eager={first === true}
          />
        )}
      </span>
      <span className="game-row-text">
        <span className="game-row-title">
          <span className="game-square" aria-hidden="true" />
          <Heading className="game-row-name">{game.name}</Heading>
          <StatePill state={state} />
        </span>
        {live ? (
          <span className="game-row-chips">
            {offered
              .filter((item) => item.service !== "news")
              .map((item) => {
                const count =
                  item.state === "active" && item.service !== "news"
                    ? countOf(figures?.service_floors?.[item.service])
                    : undefined;
                const label =
                  count != null && item.service !== "news"
                    ? t("gameCards.chip", {
                        defaultValue: "{{service}} · {{figure}}",
                        service: serviceLabel(item.service, t),
                        figure: t(`public.countFloor.${item.service}`, {
                          defaultValue: `{{amount}}+ ${countNouns[item.service]}`,
                          amount: formatNumber(count),
                        }),
                      })
                    : undefined;
                return item.state === "active" ? (
                  <Link
                    key={item.service}
                    className="game-chip"
                    to={serviceHref(game.slug, item.service)}
                  >
                    {/* One span keeps the text's spaces inside the inline-flex chip. */}
                    {label ? (
                      <span>{tabularFigures(label)}</span>
                    ) : (
                      <ServiceName item={item} />
                    )}
                  </Link>
                ) : (
                  <span key={item.service} className="game-chip" data-off="">
                    <ServiceName item={item} />
                  </span>
                );
              })}
          </span>
        ) : state === "paused" && !game.paused && sales.length > 0 ? (
          // Paused service by service: name them, as before (R-037). News is
          // left out: an unlinked "News" would look reachable (as main).
          <span className="game-row-chips">
            {sales.map((item) => (
              <span key={item.service} className="game-chip" data-off="">
                <ServiceName item={item} />
              </span>
            ))}
          </span>
        ) : (
          <span className="game-subtle">
            {state === "paused"
              ? t("gameCards.pausedLine", {
                  defaultValue: "Ordering is paused for this game.",
                })
              : t("public.servicesAreNotAvailableYet", {
                  defaultValue: "Services are not available yet",
                })}
          </span>
        )}
      </span>
      {/* Paused and not-open games are not links (R-037, card #370). */}
      {live && (
        <Link
          className="btn game-row-open"
          data-variant="secondary"
          to={`/games/${game.slug}${intent}`}
          aria-label={t("gameCards.openGame", {
            defaultValue: "Open {{game}}",
            game: game.name,
          })}
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- its replacement, React's <ViewTransition>, is not in stable React 19.2; switch when it ships
          viewTransition
        >
          {t("gameCards.open", { defaultValue: "Open" })}
        </Link>
      )}
    </div>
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
  // Card #370: the shared classifier and its order (catalog/game-state).
  const { open, paused, notOpen } = gameGroups({ games });
  const { t } = useI18n("catalog");
  const base = useId();
  const Group = headingLevel === 2 ? "h2" : "h3";
  const groups = [
    {
      key: "open",
      games: open,
      title: t("gameCards.liveGames", { defaultValue: "Live games" }),
    },
    {
      key: "paused",
      games: paused,
      title: t("gameState.paused", { defaultValue: "Paused" }),
    },
    {
      key: "later",
      games: notOpen,
      title: t("gameState.notOpenHeading", { defaultValue: "Not open yet" }),
    },
  ].filter((group) => group.games.length > 0);
  return (
    <>
      {groups.map((group) => (
        <section
          key={group.key}
          className="game-rows-group"
          aria-labelledby={`${base}-${group.key}`}
        >
          <Group id={`${base}-${group.key}`} className="game-h3">
            {group.title}
          </Group>
          <ul className="game-rows">
            {group.games.map((game) => (
              <li key={game.id}>
                {group.key === "open" ? (
                  <LiveGameRow
                    first={game === groups[0]?.games[0]}
                    game={game}
                    intent={intent}
                    headingLevel={headingLevel}
                    seed={figures?.[game.slug]}
                  />
                ) : (
                  <GameRow
                    game={game}
                    intent={intent}
                    headingLevel={headingLevel}
                    figures={null}
                  />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
