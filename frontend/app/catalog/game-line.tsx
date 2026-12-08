import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { gameNameList } from "./public-discovery";
import type { Game } from "./game-state";

/** "Not open yet: …" or "Paused: …", names joined for the page's language. */
export function GameLine({
  i18nKey,
  defaults,
  games,
  labelClass,
}: {
  i18nKey: "gameState.notOpenGames" | "gameState.pausedGames";
  defaults: string;
  games: readonly Pick<Game, "name">[];
  labelClass?: string;
}) {
  const { t, i18n, locale } = useI18n("catalog");
  return (
    <Trans
      i18n={i18n}
      t={t}
      ns="catalog"
      i18nKey={i18nKey}
      defaults={defaults}
      values={{
        games: gameNameList(
          games.map((game) => game.name),
          locale,
        ),
      }}
      components={{ label: <span className={labelClass} /> }}
    />
  );
}
