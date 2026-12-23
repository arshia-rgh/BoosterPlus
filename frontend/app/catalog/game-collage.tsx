import { useI18n } from "../i18n/provider";
import { BoardPicture } from "./board-picture";
import { byDisplayOrder, type Game } from "./game-state";
import { collageTile } from "./page-pictures";
import "../ui/world-tokens.css";
import "./game-band.css";

/** Every game's tile, as the Games and How it works bands draw it. A tile
 * without approved art keeps its label and the game's glow (card #374). */
export function GameCollage({ games }: { games: readonly Game[] }) {
  const { t, locale } = useI18n("catalog");
  const tiles = games.toSorted(byDisplayOrder).flatMap((game) => {
    const tile = collageTile(game.slug, game.art_approved);
    return tile ? [{ game, ...tile }] : [];
  });
  const drawn = tiles.filter((tile) => tile.sources);
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  if (!tiles.length) return null;
  return (
    <div
      className="game-collage"
      {...(drawn.length > 0
        ? {
            role: "img",
            "aria-label": t("games.collage", {
              defaultValue: "Artwork from {{games}}",
              games: list.format(drawn.map((tile) => tile.game.name)),
            }),
          }
        : { "aria-hidden": true })}
    >
      {tiles.map(({ game, short, sources }) => (
        <div key={game.slug} className="game-tile" data-game={game.slug}>
          {sources && (
            <BoardPicture
              sources={sources}
              sizes="(min-width: 1024px) 210px, 33vw"
              width={480}
              height={270}
              eager
            />
          )}
          <span className="game-tile-label" aria-hidden="true">
            <span className="game-square" />
            {short}
          </span>
        </div>
      ))}
    </div>
  );
}
