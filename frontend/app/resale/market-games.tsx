import { useI18n } from "../i18n/provider";
import { useEffect, useState } from "react";
import { Action, ErrorNotice, Select } from "../catalog/controls";
import { get } from "../identity/api";
import { z } from "../validation";

const schema = z.object({
  games: z.array(z.object({ slug: z.string(), name: z.string() })),
  next: z.string(),
});
type Game = z.infer<typeof schema>["games"][number];

export default function MarketGames({
  value,
  change,
}: {
  value: string;
  change: (slug: string) => void;
}) {
  const { t } = useI18n("resale");
  const [games, setGames] = useState<Game[]>([]);
  const [after, setAfter] = useState("");
  const [next, setNext] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let active = true;
    void get(`/accounts/games?after=${encodeURIComponent(after)}`, schema)
      .then((result) => {
        if (!active) return;
        setGames((current) => [
          ...new Map(
            [...current, ...result.games].map((game) => [game.slug, game]),
          ).values(),
        ]);
        setNext(result.next);
        setError(null);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [after, revision]);
  return (
    <div className="market-game-filter">
      <Select
        label={t("marketGames.game", { defaultValue: "Game" })}
        value={value}
        change={change}
        options={[
          ["", t("marketGames.allGames", { defaultValue: "All games" })],
          ...(value && !games.some((game) => game.slug === value)
            ? [
                [
                  value,
                  t("marketGames.selectedGame", {
                    defaultValue: "Selected game: {{value}}",
                    value: value,
                  }),
                ] as const,
              ]
            : []),
          ...games.map((game) => [game.slug, game.name] as const),
        ]}
      />
      {loading && (
        // Spoken only: a line that comes and goes would move the page below.
        <p role="status" className="sr-only">
          {t("marketGames.loadingGamesWithAvailableAccounts", {
            defaultValue: "Loading games with available accounts…",
          })}
        </p>
      )}
      <ErrorNotice error={error} />
      {!!error && (
        <Action
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setRevision((v) => v + 1);
          }}
        >
          {t("marketGames.retryGameChoices", {
            defaultValue: "Retry game choices",
          })}
        </Action>
      )}
      {!error && next && (
        <Action
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setAfter(next);
          }}
        >
          {t("marketGames.moreGameChoices", {
            defaultValue: "More game choices",
          })}
        </Action>
      )}
    </div>
  );
}
