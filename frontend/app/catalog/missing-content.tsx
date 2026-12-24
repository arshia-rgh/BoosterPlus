import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";

export function BackToServices({ slug }: { slug?: string | undefined }) {
  const { t } = useI18n("catalog");
  return (
    <Link
      preventScrollReset
      className="button"
      to={`/games/${encodeURIComponent(slug ?? "")}`}
    >
      {t("gameShell.backToGameServices", {
        defaultValue: "Back to game services",
      })}
    </Link>
  );
}

/** A game's page that is gone or was never there; it names nothing about it. */
export function MissingContent({
  slug,
  title: Title = "h1",
}: {
  slug?: string | undefined;
  title?: "h1" | "h2";
}) {
  const { t } = useI18n("catalog");
  return (
    <section
      className="wrap game-content-error"
      aria-labelledby="game-content-error-title"
    >
      <meta name="robots" content="noindex,nofollow" />
      <Title id="game-content-error-title">
        {t("gameShell.thisOptionIsUnavailable", {
          defaultValue: "This option is unavailable",
        })}
      </Title>
      <p>
        {t("gameShell.itMayHaveBeenChangedOrRemoved", {
          defaultValue:
            "It may have changed or been removed. This game’s other services are still available.",
        })}
      </p>
      <BackToServices slug={slug} />
    </section>
  );
}
