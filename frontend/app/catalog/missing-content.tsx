import type { ReactNode } from "react";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import "../ui/note.css";

/** A game section's own notice, and the quiet way back (canvas GameReviews). */
export function SectionNotice({
  slug,
  title,
  as: Title,
  action,
  children,
}: {
  slug?: string | undefined;
  title: string;
  as: "h1" | "h2";
  /** What failed can be tried again: a red notice, announced at once. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n("catalog");
  return (
    <section
      className="game-content-error"
      aria-labelledby="game-content-error-title"
    >
      <meta name="robots" content="noindex,nofollow" />
      <div
        className="ui-note"
        data-tone={action ? "danger" : "neutral"}
        role={action ? "alert" : undefined}
      >
        {action && <Icon name="warning" className="ui-note-icon" />}
        <div className="ui-note-body">
          <Title
            id="game-content-error-title"
            className="game-content-error-title"
          >
            {title}
          </Title>
          <span>{children}</span>
          <div className="game-content-error-actions">
            {action}
            <Link
              preventScrollReset
              className="ui-link"
              to={`/games/${encodeURIComponent(slug ?? "")}`}
            >
              {t("gameShell.backToGameServices", {
                defaultValue: "Back to game services",
              })}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A game's page that is gone or was never there; it names nothing about it. */
export function MissingContent({
  slug,
  title = "h1",
}: {
  slug?: string | undefined;
  title?: "h1" | "h2";
}) {
  const { t } = useI18n("catalog");
  return (
    <SectionNotice
      slug={slug}
      as={title}
      title={t("gameShell.thisOptionIsUnavailable", {
        defaultValue: "This option is unavailable",
      })}
    >
      {t("gameShell.itMayHaveBeenChangedOrRemoved", {
        defaultValue:
          "It may have changed or been removed. This game’s other services are still available.",
      })}
    </SectionNotice>
  );
}
